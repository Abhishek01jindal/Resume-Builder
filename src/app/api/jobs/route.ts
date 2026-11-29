import { NextRequest, NextResponse } from "next/server";

interface JobListing {
  slug?: string;
  company_name?: string;
  title?: string;
  description?: string;
  tags?: string[];
  location?: string;
  url?: string;
  created_at?: number;
  remote?: boolean;
}

const stripHtml = (value = "") =>
  value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const keywords: string[] = Array.isArray(body.keywords)
      ? body.keywords
          .filter((keyword: unknown): keyword is string => typeof keyword === "string")
          .map((keyword: string) => keyword.toLowerCase().trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];
    const location =
      typeof body.location === "string" ? body.location.toLowerCase().trim() : "";
    const jobTitle =
      typeof body.jobTitle === "string" ? body.jobTitle.trim() : keywords[0];
    const searchKeywords = Array.from(
      new Set([jobTitle, ...keywords].filter((keyword): keyword is string => Boolean(keyword)))
    ).slice(0, 15);

    if (!keywords.length) {
      return NextResponse.json(
        { success: false, message: "Add resume skills or experience first." },
        { status: 400 }
      );
    }

    const response = await fetch("https://www.arbeitnow.com/api/job-board-api", {
      headers: { Accept: "application/json" },
      next: { revalidate: 900 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: "The jobs service is currently unavailable." },
        { status: 502 }
      );
    }

    const payload = (await response.json()) as { data?: JobListing[] };
    const jobs = (payload.data ?? [])
      .map((job) => {
        const searchableText = [
          job.title,
          job.company_name,
          job.description ? stripHtml(job.description) : "",
          ...(job.tags ?? []),
          job.location,
        ]
          .join(" ")
          .toLowerCase();
        const matchingKeywords = searchKeywords.filter((keyword: string) =>
          searchableText.includes(keyword)
        );
        const locationMatches =
          !location ||
          searchableText.includes(location) ||
          searchableText.includes("remote");

        return {
          ...job,
          description: stripHtml(job.description).slice(0, 240),
          matchingKeywords,
          score:
            matchingKeywords.length * 3 +
            (job.title && jobTitle && job.title.toLowerCase().includes(jobTitle.toLowerCase())
              ? 8
              : 0),
          locationMatches,
        };
      })
      .filter((job) => job.matchingKeywords.length > 0 && job.locationMatches)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((job) => ({
        title: job.title ?? "Untitled role",
        company: job.company_name ?? "Unknown company",
        location: job.location ?? (job.remote ? "Remote" : "Location not specified"),
        description: job.description,
        tags: job.tags ?? [],
        matchingKeywords: job.matchingKeywords,
        url:
          job.url ??
          (job.slug ? `https://www.arbeitnow.com/view/${job.slug}` : ""),
      }))
      .filter((job) => job.url);

    return NextResponse.json(
      {
        success: true,
        message: "Jobs found successfully",
        data: {
          jobs,
          searchLinks: {
            google: `https://www.google.com/search?q=${encodeURIComponent(`${jobTitle} ${location} jobs`)}`,
            googleJobs: `https://www.google.com/search?q=${encodeURIComponent(`${jobTitle} ${location} jobs`)}&ibp=htl;jobs`,
            internshala: `https://internshala.com/internships/keywords-${encodeURIComponent(jobTitle.toLowerCase().replace(/\s+/g, "-"))}/`,
            fiverr: `https://www.fiverr.com/search/gigs?query=${encodeURIComponent(jobTitle)}`,
          },
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error searching jobs:", error);
    return NextResponse.json(
      { success: false, message: "Unable to search jobs right now." },
      { status: 500 }
    );
  }
}
