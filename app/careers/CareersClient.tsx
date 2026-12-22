"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  IndianRupee,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  type AtsJob,
  fetchLiveAtsJobs,
  getJobScreeningForm,
  getJobAssessmentQuiz,
} from "./careers-data";
import { ApplyForm } from "./ApplyForm";

export function CareersClient({ jobs: initialJobs }: { jobs: AtsJob[] }) {
  const [jobs, setJobs] = useState<AtsJob[]>(initialJobs);
  const [titleQuery, setTitleQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("All");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [activeApplyJob, setActiveApplyJob] = useState<AtsJob | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLiveAtsJobs().then((liveJobs) => {
      if (!cancelled && liveJobs && liveJobs.length > 0) {
        setJobs(liveJobs);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const departments = useMemo(
    () => ["All", ...Array.from(new Set(jobs.map((j) => j.department))).sort()],
    [jobs]
  );

  const employmentTypes = useMemo(
    () => ["All", ...Array.from(new Set(jobs.map((j) => j.employmentType))).sort()],
    [jobs]
  );

  const locations = useMemo(
    () => ["All", ...Array.from(new Set(jobs.map((j) => j.location))).sort()],
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    const tq = titleQuery.trim().toLowerCase();
    const lq = locationQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesTitle =
        !tq ||
        job.title.toLowerCase().includes(tq) ||
        job.department.toLowerCase().includes(tq) ||
        job.summary.toLowerCase().includes(tq);

      const matchesLocationSearch =
        !lq ||
        job.location.toLowerCase().includes(lq) ||
        job.city.toLowerCase().includes(lq) ||
        job.state.toLowerCase().includes(lq) ||
        job.workMode.toLowerCase().includes(lq);

      const matchesDepartment =
        selectedDepartment === "All" || job.department === selectedDepartment;

      const matchesType =
        selectedType === "All" || job.employmentType === selectedType;

      const matchesLocationFilter =
        selectedLocation === "All" || job.location === selectedLocation;

      return (
        matchesTitle &&
        matchesLocationSearch &&
        matchesDepartment &&
        matchesType &&
        matchesLocationFilter
      );
    });
  }, [
    jobs,
    titleQuery,
    locationQuery,
    selectedDepartment,
    selectedType,
    selectedLocation,
  ]);

  const hasActiveFilters =
    titleQuery.trim() !== "" ||
    locationQuery.trim() !== "" ||
    selectedDepartment !== "All" ||
    selectedType !== "All" ||
    selectedLocation !== "All";

  function resetFilters() {
    setTitleQuery("");
    setLocationQuery("");
    setSelectedDepartment("All");
    setSelectedType("All");
    setSelectedLocation("All");
  }

  useEffect(() => {
    if (!activeApplyJob) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActiveApplyJob(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeApplyJob]);

  return (
    <main className="tm-careers-page">
      {/* 1. HERO SECTION */}
      <section className="tm-careers-hero" aria-labelledby="careers-hero-heading">
        <div className="tm-careers-container">
          <div className="tm-careers-hero-grid">
            <div>
              <span className="tm-careers-eyebrow">
                Careers at TeaMax Café
              </span>
              <h1 id="careers-hero-heading">
                Brew Your Career With <span>India&apos;s Growing</span> Café Brand
              </h1>
              <p className="tm-careers-hero-lead">
                Join the people behind TeaMax Café — a venture of Ashoka Group
                (since 1969). From vibrant neighborhood cafés to our national
                franchise expansion team, we build welcoming spaces and rewarding
                careers across India.
              </p>

              {/* <div className="tm-careers-hero-stats">
                <span className="tm-careers-hero-pill">
                  <Building2 size={16} />
                  Ashoka Group Heritage
                </span>
                <span className="tm-careers-hero-pill">
                  <Users size={16} />
                  People-First Culture
                </span>
                <span className="tm-careers-hero-pill">
                  <Sparkles size={16} />
                  Fast 30-Second Apply
                </span>
              </div> */}
            </div>

            <div className="tm-careers-hero-card">
              <span className="tm-careers-hero-card-label">
                Simple Hiring Process
              </span>
              <h2>Apply in under a minute</h2>
              <p>
                No lengthy forms. Share your name, mobile number, and resume —
                our Ashoka Group ATS automatically matches your profile with the
                right role.
              </p>
              <ul className="tm-careers-hero-checklist">
                <li>
                  <CheckCircle2 size={16} />
                  <span>Minimal 3-field application</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Direct review by our hiring team</span>
                </li>
                <li>
                  <CheckCircle2 size={16} />
                  <span>Growth across stores &amp; corporate roles</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SEARCH & FILTERS */}
      <section
        className="tm-careers-search-wrap"
        aria-label="Search and filter open positions"
      >
        <div className="tm-careers-container">
          <div className="tm-careers-search-box">
            <div className="tm-careers-search-row">
              <div className="tm-careers-input-group">
                <span className="tm-careers-input-icon" aria-hidden="true">
                  <Search size={18} />
                </span>
                <input
                  type="search"
                  className="tm-careers-input"
                  placeholder="Search by job title or keyword (e.g. Store Manager, Barista)"
                  aria-label="Search by job title"
                  value={titleQuery}
                  onChange={(e) => setTitleQuery(e.target.value)}
                />
              </div>

              <div className="tm-careers-input-group">
                <span className="tm-careers-input-icon" aria-hidden="true">
                  <MapPin size={18} />
                </span>
                <input
                  type="search"
                  className="tm-careers-input"
                  placeholder="Search by city or state (e.g. Hyderabad, Bengaluru)"
                  aria-label="Search by location"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                />
              </div>

              <a
                href="#open-positions"
                className="tm-careers-btn tm-careers-btn-yellow tm-careers-btn-search"
              >
                Find Jobs
                <ArrowRight size={16} />
              </a>
            </div>

            <div className="tm-careers-filters-row">
              <div className="tm-careers-filter-field">
                <label htmlFor="careers-dept-filter">Department</label>
                <select
                  id="careers-dept-filter"
                  className="tm-careers-select"
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept === "All" ? "All Departments" : dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tm-careers-filter-field">
                <label htmlFor="careers-type-filter">Employment Type</label>
                <select
                  id="careers-type-filter"
                  className="tm-careers-select"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                >
                  {employmentTypes.map((type) => (
                    <option key={type} value={type}>
                      {type === "All" ? "All Types" : type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tm-careers-filter-field">
                <label htmlFor="careers-loc-filter">Location</label>
                <select
                  id="careers-loc-filter"
                  className="tm-careers-select"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc === "All" ? "All Locations" : loc}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  className="tm-careers-btn tm-careers-btn-ghost"
                  onClick={resetFilters}
                >
                  <RotateCcw size={15} />
                  Clear
                </button>
              ) : (
                <div aria-hidden="true" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. OPEN POSITIONS LISTING */}
      <section
        id="open-positions"
        className="tm-careers-listings"
        aria-labelledby="open-positions-heading"
      >
        <div className="tm-careers-container">
          <div className="tm-careers-results-bar">
            <h2 id="open-positions-heading">Open Positions</h2>
            <span className="tm-careers-results-count">
              Showing {filteredJobs.length} of {jobs.length}{" "}
              {jobs.length === 1 ? "role" : "roles"}
            </span>
          </div>

          {filteredJobs.length > 0 ? (
            <div className="tm-careers-grid">
              {filteredJobs.map((job) => {
                const screeningForm = getJobScreeningForm(job);
                const assessmentQuiz = getJobAssessmentQuiz(job);
                const hasAssessments = Boolean(screeningForm || assessmentQuiz);

                return (
                  <article key={job.id} className="tm-job-card">
                    <div>
                      <div className="tm-job-card-top">
                        <span className="tm-job-dept-badge">{job.department}</span>
                        <span className="tm-job-type-badge">
                          {job.employmentType} · {job.workMode}
                        </span>
                      </div>

                      <h3 className="tm-job-title">
                        <Link href={`/careers/${job.slug}/`}>{job.title}</Link>
                      </h3>

                      <p className="tm-job-summary">{job.summary}</p>

                      <div className="tm-job-meta">
                        <div className="tm-job-meta-item">
                          <MapPin size={16} />
                          <span>{job.location}</span>
                        </div>
                        <div className="tm-job-meta-item">
                          <Briefcase size={16} />
                          <span>Experience: {job.experience}</span>
                        </div>
                        <div className="tm-job-meta-item">
                          <Clock size={16} />
                          <span>{job.employmentType}</span>
                        </div>
                        {job.salary && (
                          <div className="tm-job-meta-item">
                            <IndianRupee size={16} />
                            <span>{job.salary}</span>
                          </div>
                        )}
                      </div>

                      {hasAssessments && (
                        <div
                          className="tm-job-assessments"
                          aria-label="Required assessments"
                        >
                          {screeningForm && (
                            <div className="tm-job-assessment-item">
                              <span className="tm-job-assessment-label">
                                <ClipboardList size={14} />
                                Screening Form Required
                              </span>
                              <span className="tm-job-assessment-name">
                                {screeningForm.name}
                              </span>
                            </div>
                          )}

                          {assessmentQuiz && (
                            <div className="tm-job-assessment-item">
                              <span className="tm-job-assessment-label">
                                <FileCheck2 size={14} />
                                Assessment Quiz Required
                              </span>
                              <span className="tm-job-assessment-name">
                                {assessmentQuiz.name}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="tm-job-card-actions">
                      <Link
                        href={`/careers/${job.slug}/`}
                        className="tm-careers-btn tm-careers-btn-outline"
                      >
                        View Details
                      </Link>
                      <button
                        type="button"
                        className="tm-careers-btn tm-careers-btn-primary"
                        onClick={() => setActiveApplyJob(job)}
                      >
                        Apply Now
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="tm-careers-empty">
              <Briefcase size={34} color="#263c3d" />
              <h3>No matching positions found</h3>
              <p>
                Try adjusting your search keywords or clearing the active
                filters to view all open roles.
              </p>
              <button
                type="button"
                className="tm-careers-btn tm-careers-btn-primary"
                onClick={resetFilters}
              >
                Show All Open Roles
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. QUICK APPLY MODAL */}
      {activeApplyJob && (
        <div
          className="tm-careers-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apply-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveApplyJob(null);
          }}
        >
          <div
            className={`tm-careers-modal ${getJobScreeningForm(activeApplyJob) ||
                getJobAssessmentQuiz(activeApplyJob)
                ? "tm-careers-modal--wide"
                : ""
              }`}
          >
            <div className="tm-careers-modal-head">
              <div>
                <h2 id="apply-modal-title">Apply for {activeApplyJob.title}</h2>
                <p>
                  {activeApplyJob.location} · {activeApplyJob.employmentType} ·{" "}
                  {activeApplyJob.atsJobId}
                </p>
              </div>
              <button
                type="button"
                className="tm-careers-modal-close"
                aria-label="Close application modal"
                onClick={() => setActiveApplyJob(null)}
              >
                <X size={18} />
              </button>
            </div>

            <ApplyForm job={activeApplyJob} />
          </div>
        </div>
      )}
    </main>
  );
}
