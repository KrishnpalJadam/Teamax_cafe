import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  IndianRupee,
  MapPin,
} from "lucide-react";
import { Header, Footer, JsonLd } from "../../components";
import {
  getAtsJobs,
  getAtsJobBySlug,
  getJobScreeningForm,
  getJobAssessmentQuiz,
} from "../careers-data";
import { ApplyForm } from "../ApplyForm";
import "../careers.css";

export const dynamic = "force-static";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return getAtsJobs().map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const job = getAtsJobBySlug(slug);

  if (!job) {
    return {
      title: "Role Not Found | TeaMax Cafe Careers",
      robots: { index: false, follow: false },
    };
  }

  const canonical = `${siteUrl}/careers/${encodeURIComponent(job.slug)}/`;
  const title = `${job.title} (${job.city}) | TeaMax Cafe Careers`;

  return {
    title,
    description: job.summary,
    alternates: { canonical },
    openGraph: {
      title,
      description: job.summary,
      url: canonical,
      type: "website",
      images: [
        {
          url: "/images/cafe-interior.jpg",
          width: 1080,
          height: 864,
          alt: `${job.title} at TeaMax Café`,
        },
      ],
    },
  };
}

export default async function CareerJobDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const job = getAtsJobBySlug(slug);

  if (!job) {
    notFound();
  }

  const screeningForm = getJobScreeningForm(job);
  const assessmentQuiz = getJobAssessmentQuiz(job);
  const hasSelectionAssessments = Boolean(screeningForm || assessmentQuiz);

  const pageUrl = `${siteUrl}/careers/${encodeURIComponent(job.slug)}/`;

  const jobPostingSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "JobPosting",
        "@id": `${pageUrl}#job`,
        title: job.title,
        description: `${job.description} Responsibilities: ${job.responsibilities.join(" ")} Required Skills: ${job.requiredSkills.join(" ")}`,
        datePosted: job.postedAt,
        employmentType: job.employmentType.toUpperCase().replace("-", "_"),
        hiringOrganization: {
          "@type": "Organization",
          name: "TeaMax Café (Ashoka Group)",
          sameAs: `${siteUrl}/`,
          logo: `${siteUrl}/images/logo4.png`,
        },
        jobLocation: {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            addressLocality: job.city,
            addressRegion: job.state,
            addressCountry: "IN",
          },
        },
        identifier: {
          "@type": "PropertyValue",
          name: "Ashoka Group ATS",
          value: job.atsJobId,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Careers",
            item: `${siteUrl}/careers/`,
          },
          { "@type": "ListItem", position: 3, name: job.title, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <Header active="/careers" />

      <main className="tm-careers-page">
        {/* TOP HERO */}
        <section className="tm-job-detail-hero">
          <div className="tm-careers-container">
            <Link href="/careers/" className="tm-job-breadcrumb">
              <ArrowLeft size={16} />
              Back to All Open Positions
            </Link>

            <div className="tm-job-detail-badges">
              <span className="tm-job-dept-badge">{job.department}</span>
              <span className="tm-job-type-badge">
                {job.employmentType} · {job.workMode}
              </span>
              <span className="tm-job-type-badge">Ref: {job.atsJobId}</span>
            </div>

            <h1>{job.title}</h1>

            <div className="tm-job-detail-meta-strip">
              <span>
                <MapPin size={16} />
                {job.location}
              </span>
              <span>
                <Briefcase size={16} />
                Experience: {job.experience}
              </span>
              <span>
                <Clock size={16} />
                {job.employmentType}
              </span>
              {job.salary && (
                <span>
                  <IndianRupee size={16} />
                  {job.salary}
                </span>
              )}
              <span>
                <Building2 size={16} />
                {job.brand} · {job.organization}
              </span>
            </div>
          </div>
        </section>

        {/* BODY + STICKY APPLY CARD */}
        <section className="tm-job-detail-body">
          <div className="tm-careers-container">
            <div className="tm-job-detail-grid">
              {/* LEFT: DESCRIPTION, RESPONSIBILITIES, SKILLS */}
              <div className="tm-job-detail-card">
                <div className="tm-job-section">
                  <h2>About the Role</h2>
                  <p>{job.description}</p>
                </div>

                <div className="tm-job-section">
                  <h2>Key Responsibilities</h2>
                  <ul className="tm-job-list">
                    {job.responsibilities.map((item) => (
                      <li key={item}>
                        <span className="tm-job-list-dot" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="tm-job-section">
                  <h2>Required Skills &amp; Qualifications</h2>
                  <ul className="tm-job-list">
                    {job.requiredSkills.map((skill) => (
                      <li key={skill}>
                        <CheckCircle2
                          size={17}
                          color="#263c3d"
                          style={{ marginTop: "3px", flexShrink: 0 }}
                        />
                        <span>{skill}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {hasSelectionAssessments && (
                  <div
                    className="tm-job-section"
                    aria-labelledby="selection-process-heading"
                  >
                    <h2 id="selection-process-heading">Selection Process</h2>
                    <div className="tm-selection-process-list">
                      {screeningForm && (
                        <div className="tm-selection-process-item">
                          <div className="tm-selection-process-icon" aria-hidden="true">
                            <ClipboardList size={18} />
                          </div>
                          <div>
                            <div className="tm-selection-process-title">
                              <strong>Screening Form:</strong> {screeningForm.name}
                            </div>
                            <p className="tm-selection-process-desc">
                              {screeningForm.description}
                            </p>
                          </div>
                        </div>
                      )}

                      {assessmentQuiz && (
                        <div className="tm-selection-process-item">
                          <div className="tm-selection-process-icon" aria-hidden="true">
                            <FileCheck2 size={18} />
                          </div>
                          <div>
                            <div className="tm-selection-process-title">
                              <strong>Assessment Quiz:</strong> {assessmentQuiz.name}
                            </div>
                            <p className="tm-selection-process-desc">
                              {assessmentQuiz.description}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="tm-job-section">
                  <h2>Why Join TeaMax Café</h2>
                  <ul className="tm-job-list">
                    {job.benefits.map((benefit) => (
                      <li key={benefit}>
                        <span className="tm-job-list-dot" aria-hidden="true" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* RIGHT: MINIMAL APPLY NOW FORM */}
              <aside
                id="apply-now"
                className="tm-job-apply-sidebar"
                aria-labelledby="apply-sidebar-heading"
              >
                <h2 id="apply-sidebar-heading">Apply Now</h2>
                <p className="tm-job-apply-sub">
                  Submit your details and resume below. Our Ashoka Group ATS
                  will review your resume automatically.
                </p>

                <ApplyForm job={job} />
              </aside>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <JsonLd data={jobPostingSchema} />
    </>
  );
}
