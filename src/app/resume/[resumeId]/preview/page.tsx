"use client";

import axios from "axios";
import { ArrowLeft, BarChart3, Bold, BriefcaseBusiness, ChevronLeft, ChevronRight, Download, ExternalLink, GitBranch, Globe, Italic, Loader2, Mail, MapPin, Phone, Save, Search, Underline } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface ResumeData {
  previewContent?: string;
  title?: string;
  summary?: string;
  personalInfo?: {
    fullname?: string;
    fullName?: string;
    email?: string;
    mobile?: string;
    phone?: string;
    location?: string;
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  education?: Array<{
    institute?: string;
    degree?: string;
    startDate?: string;
    endDate?: string;
  }>;
  workExperience?: Array<{
    company?: string;
    position?: string;
    startDate?: string;
    endDate?: string;
    description?: string;
  }>;
  projects?: Array<{
    title?: string;
    description?: string;
    techStack?: string[];
    githubUrl?: string;
    liveUrl?: string;
  }>;
  skills?: string[];
}

interface AtsResult {
  atsScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  recommendations: string[];
}

interface JobResult {
  title: string;
  company: string;
  location: string;
  description: string;
  tags: string[];
  matchingKeywords: string[];
  url: string;
}

interface JobSearchLinks {
  google: string;
  googleJobs: string;
  internshala: string;
  fiverr: string;
}

const formatDate = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

export default function ResumePreviewPage() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const router = useRouter();
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCheckingAts, setIsCheckingAts] = useState(false);
  const [atsResult, setAtsResult] = useState<AtsResult | null>(null);
  const [jobs, setJobs] = useState<JobResult[]>([]);
  const [jobSearchLinks, setJobSearchLinks] = useState<JobSearchLinks | null>(null);
  const [activeJobIndex, setActiveJobIndex] = useState(0);
  const [jobLocation, setJobLocation] = useState("");
  const [isSearchingJobs, setIsSearchingJobs] = useState(false);
  const editorRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const fetchResume = async () => {
      try {
        const { data } = await axios.get(`/api/resume/${resumeId}`);
        setResume(data.data ?? data.resume ?? null);
      } catch {
        setError("Unable to load this resume.");
      }
    };

    fetchResume();
  }, [resumeId]);

  if (error) {
    return <div className="p-10 text-center text-red-600">{error}</div>;
  }

  if (!resume) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-violet-600" />
      </div>
    );
  }

  const personalInfo = resume.personalInfo ?? {};
  const name = personalInfo.fullname ?? personalInfo.fullName ?? "Your Name";
  const phone = personalInfo.mobile ?? personalInfo.phone;

  const formatText = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command);
  };

  const savePreview = async () => {
    if (!editorRef.current) return;
    try {
      setIsSaving(true);
      await axios.patch(`/api/resume/${resumeId}`, {
        previewContent: editorRef.current.innerHTML,
      });
      setIsEditing(false);
    } catch {
      setError("Unable to save preview changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const getResumeText = () => {
    if (editorRef.current) return editorRef.current.innerText;

    return [
      name,
      personalInfo.email,
      phone,
      personalInfo.location,
      resume.summary,
      ...(resume.workExperience ?? []).flatMap((item) => [
        item.position,
        item.company,
        item.description,
      ]),
      ...(resume.projects ?? []).flatMap((project) => [
        project.title,
        project.description,
        ...(project.techStack ?? []),
      ]),
      ...(resume.education ?? []).flatMap((item) => [item.degree, item.institute]),
      ...(resume.skills ?? []),
    ]
      .filter(Boolean)
      .join("\n");
  };

  const checkAtsScore = async () => {
    try {
      setIsCheckingAts(true);
      setError("");
      const { data } = await axios.post("/api/ai/ats-score", {
        resumeText: getResumeText(),
      });
      const rawResult = data.data?.AtsScore;
      const result = typeof rawResult === "string" ? JSON.parse(rawResult) : rawResult;
      setAtsResult(result);
    } catch {
      setError("Unable to generate the ATS score. Please try again.");
    } finally {
      setIsCheckingAts(false);
    }
  };

  const findJobs = async () => {
    try {
      setIsSearchingJobs(true);
      setError("");
      const keywords = [
        ...(resume.skills ?? []),
        ...(resume.workExperience ?? []).map((item) => item.position ?? ""),
        ...(resume.projects ?? []).map((project) => project.title ?? ""),
      ]
        .join(",")
        .split(",")
        .map((keyword) => keyword.trim())
        .filter(Boolean);
      const { data } = await axios.post("/api/jobs", {
        keywords,
        location: jobLocation,
        jobTitle: resume.workExperience?.[0]?.position ?? keywords[0] ?? "software developer",
      });
      setJobs(data.data?.jobs ?? []);
      setJobSearchLinks(data.data?.searchLinks ?? null);
      setActiveJobIndex(0);
    } catch {
      setError("Unable to find jobs right now. Please try again.");
    } finally {
      setIsSearchingJobs(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-6 flex max-w-4xl justify-between print:hidden">
        <button
          onClick={() => router.push(`/resume/${resumeId}`)}
          className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2"
        >
          <ArrowLeft size={18} />
          Edit resume
        </button>
        <div className="flex items-center gap-2">
          {isEditing && (
            <div className="flex items-center gap-1 rounded-xl border bg-white p-1">
              <button onClick={() => formatText("bold")} className="p-2" title="Bold"><Bold size={16} /></button>
              <button onClick={() => formatText("italic")} className="p-2" title="Italic"><Italic size={16} /></button>
              <button onClick={() => formatText("underline")} className="p-2" title="Underline"><Underline size={16} /></button>
              <button onClick={() => formatText("insertUnorderedList")} className="px-2 py-1 text-sm" title="Bullet list">• List</button>
            </div>
          )}
          {isEditing ? (
            <button onClick={savePreview} disabled={isSaving} className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-white">
              <Save size={16} /> {isSaving ? "Saving..." : "Save changes"}
            </button>
          ) : (
            <button onClick={() => setIsEditing(true)} className="rounded-xl border bg-white px-4 py-2 text-slate-900">
              Edit preview
            </button>
          )}
          <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-white">
            <Download size={16} /> Download / Print
          </button>
        </div>
      </div>

      <main
        ref={editorRef}
        contentEditable={isEditing}
        suppressContentEditableWarning
        className={`mx-auto max-w-4xl bg-white p-8 text-slate-800 shadow-lg print:max-w-none print:shadow-none sm:p-12 ${isEditing ? "outline-2 outline-dashed outline-violet-500" : ""}`}
      >
        {resume.previewContent ? (
          <div dangerouslySetInnerHTML={{ __html: resume.previewContent }} />
        ) : (
          <>
        <header className="border-b-2 border-slate-800 pb-5">
          <h1 className="text-4xl font-bold uppercase tracking-wide">{name}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            {personalInfo.email && <span className="flex items-center gap-1"><Mail size={14} />{personalInfo.email}</span>}
            {phone && <span className="flex items-center gap-1"><Phone size={14} />{phone}</span>}
            {personalInfo.location && <span className="flex items-center gap-1"><MapPin size={14} />{personalInfo.location}</span>}
            {personalInfo.github && <a href={personalInfo.github} className="flex items-center gap-1 text-violet-700"><GitBranch size={14} />GitHub</a>}
            {personalInfo.linkedin && <a href={personalInfo.linkedin} className="text-violet-700">LinkedIn</a>}
            {personalInfo.portfolio && <a href={personalInfo.portfolio} className="flex items-center gap-1 text-violet-700"><ExternalLink size={14} />Portfolio</a>}
          </div>
        </header>

        {resume.summary && <Section title="Summary"><p className="whitespace-pre-line">{resume.summary}</p></Section>}

        {!!resume.workExperience?.length && (
          <Section title="Experience">
            {resume.workExperience.map((item, index) => (
              <article key={`${item.company}-${index}`} className="mb-5 last:mb-0">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-bold">{item.position}</h3>
                  <span className="text-sm text-slate-500">{formatDate(item.startDate)}{item.startDate && " - "}{formatDate(item.endDate) || "Present"}</span>
                </div>
                <p className="font-medium text-violet-700">{item.company}</p>
                {item.description && <p className="mt-1 whitespace-pre-line text-sm">{item.description}</p>}
              </article>
            ))}
          </Section>
        )}

        {!!resume.projects?.length && (
          <Section title="Projects">
            {resume.projects.map((project, index) => (
              <article key={`${project.title}-${index}`} className="mb-4 last:mb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold">{project.title}</h3>
                  {project.githubUrl && <a href={project.githubUrl} className="text-violet-700"><GitBranch size={15} /></a>}
                  {project.liveUrl && <a href={project.liveUrl} className="text-violet-700"><ExternalLink size={15} /></a>}
                </div>
                {project.techStack?.length ? <p className="text-sm font-medium text-slate-500">{project.techStack.join(" • ")}</p> : null}
                {project.description && <p className="mt-1 whitespace-pre-line text-sm">{project.description}</p>}
              </article>
            ))}
          </Section>
        )}

        {!!resume.education?.length && (
          <Section title="Education">
            {resume.education.map((item, index) => (
              <div key={`${item.institute}-${index}`} className="mb-3 last:mb-0">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-bold">{item.degree}</h3>
                  <span className="text-sm text-slate-500">{formatDate(item.startDate)}{item.startDate && " - "}{formatDate(item.endDate)}</span>
                </div>
                <p className="text-violet-700">{item.institute}</p>
              </div>
            ))}
          </Section>
        )}

        {!!resume.skills?.length && (
          <Section title="Skills">
            <div className="flex flex-wrap gap-2">
              {resume.skills.map((skill) => <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-sm">{skill}</span>)}
            </div>
          </Section>
        )}
          </>
        )}
      </main>

      <section className="mx-auto mt-6 max-w-4xl print:hidden">
        <div className="rounded-2xl bg-white p-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">ATS checker</h2>
              <p className="text-sm text-slate-600">Analyze your resume for ATS readability and keyword strength.</p>
            </div>
            <button
              onClick={checkAtsScore}
              disabled={isCheckingAts}
              className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-white disabled:opacity-60"
            >
              <BarChart3 size={18} />
              {isCheckingAts ? "Analyzing..." : "Check ATS score"}
            </button>
          </div>

          {atsResult && (
            <div className="mt-5 border-t border-slate-200 pt-5">
              <div className="flex items-center gap-4">
                <div className="text-4xl font-bold text-violet-700">{atsResult.atsScore}<span className="text-lg">/100</span></div>
                <p className="text-slate-700">{atsResult.summary}</p>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <AtsList title="Strengths" items={atsResult.strengths} />
                <AtsList title="Improvements" items={atsResult.improvements} />
                <AtsList title="Recommendations" items={atsResult.recommendations} />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto mt-6 max-w-4xl print:hidden">
        <div className="rounded-2xl bg-white p-5 shadow-lg">
          <div className="flex items-center gap-3">
            <BriefcaseBusiness className="text-violet-600" />
            <div>
              <h2 className="text-xl font-bold text-slate-900">Jobs matched to your resume</h2>
              <p className="text-sm text-slate-600">Find current listings using your skills and experience.</p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={jobLocation}
              onChange={(event) => setJobLocation(event.target.value)}
              placeholder="Preferred location (optional)"
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2 text-slate-900"
            />
            <button
              onClick={findJobs}
              disabled={isSearchingJobs}
              className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-white disabled:opacity-60"
            >
              <Search size={17} /> {isSearchingJobs ? "Searching..." : "Find jobs"}
            </button>
          </div>
          {!!jobs.length && (
            <div className="relative mt-5 rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
                <span>Matched jobs</span>
                <span>{activeJobIndex + 1} of {jobs.length}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous job"
                  onClick={() => setActiveJobIndex((index) => (index - 1 + jobs.length) % jobs.length)}
                  disabled={jobs.length < 2}
                  className="shrink-0 rounded-full border border-slate-300 p-2 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={20} />
                </button>

                <article className="min-h-56 flex-1">
                  {(() => {
                    const job = jobs[activeJobIndex];

                    return (
                      <>
                        <h3 className="font-bold text-slate-900">{job.title}</h3>
                        <p className="mt-1 text-sm font-medium text-slate-700">{job.company} · {job.location}</p>
                        <p className="mt-2 text-sm text-slate-600">{job.description}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {job.matchingKeywords.slice(0, 5).map((keyword) => (
                            <span key={keyword} className="rounded-full bg-violet-100 px-2 py-1 text-xs text-violet-700">{keyword}</span>
                          ))}
                        </div>
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-4 inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
                        >
                          Apply on job site <ExternalLink size={14} />
                        </a>
                      </>
                    );
                  })()}
                </article>

                <button
                  type="button"
                  aria-label="Next job"
                  onClick={() => setActiveJobIndex((index) => (index + 1) % jobs.length)}
                  disabled={jobs.length < 2}
                  className="shrink-0 rounded-full border border-slate-300 p-2 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          )}
          {jobSearchLinks && (
            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="text-sm font-semibold text-slate-800">Search more related opportunities</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <JobSourceLink href={jobSearchLinks.googleJobs} label="Google Jobs" />
                <JobSourceLink href={jobSearchLinks.google} label="Google Search" />
                <JobSourceLink href={jobSearchLinks.internshala} label="Internshala" />
                <JobSourceLink href={jobSearchLinks.fiverr} label="Fiverr gigs" />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                These links open live search results for your resume role. Verify the employer and application page before applying.
              </p>
            </div>
          )}
          {jobs.length === 0 && !isSearchingJobs && (
            <p className="mt-4 text-sm text-slate-500">Click “Find jobs” to search current listings.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function AtsList({ title, items = [] }: { title: string; items?: string[] }) {
  return (
    <div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
        {items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}
      </ul>
    </div>
  );
}

function JobSourceLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
    >
      <Globe size={14} />
      {label}
      <ExternalLink size={13} />
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-3 border-b border-slate-300 pb-1 text-lg font-bold uppercase tracking-wider text-violet-700">{title}</h2>
      {children}
    </section>
  );
}
