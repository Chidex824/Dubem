import { useMemo, useState } from "react";

const CATEGORIES = [
  "Project management",
  "Data & analytics",
  "Marketing & sales",
  "Business tools",
  "Workplace skills",
];

const COURSES = [
  {
    title: "Google Project Management Professional Certificate",
    provider: "Google on Coursera",
    category: "Project management",
    format: "Professional certificate",
    summary: "Build practical project planning, Agile, stakeholder communication, and risk management skills.",
    skills: ["Project planning", "Agile", "Stakeholder management"],
    url: "https://www.coursera.org/professional-certificates/google-project-management",
  },
  {
    title: "Google Data Analytics Professional Certificate",
    provider: "Google on Coursera",
    category: "Data & analytics",
    format: "Professional certificate",
    summary: "Learn the data analysis process and practice using spreadsheets, SQL, and visualization tools.",
    skills: ["Data analysis", "SQL", "Data visualization"],
    url: "https://www.coursera.org/professional-certificates/google-data-analytics",
  },
  {
    title: "Google Digital Marketing & E-commerce Professional Certificate",
    provider: "Google on Coursera",
    category: "Marketing & sales",
    format: "Professional certificate",
    summary: "Develop practical skills in digital marketing, online stores, customer engagement, and analytics.",
    skills: ["Digital marketing", "E-commerce", "Analytics"],
    url: "https://www.coursera.org/professional-certificates/google-digital-marketing-ecommerce",
  },
  {
    title: "Digital Marketing Certification Course",
    provider: "HubSpot Academy",
    category: "Marketing & sales",
    format: "Certification course",
    summary: "Explore digital marketing strategy, content, SEO, social media, and performance measurement.",
    skills: ["Content strategy", "SEO", "Campaigns"],
    url: "https://academy.hubspot.com/courses/digital-marketing",
  },
  {
    title: "Improving Communication Skills",
    provider: "University of Pennsylvania on Coursera",
    category: "Workplace skills",
    format: "Course",
    summary: "Strengthen communication habits for professional conversations, presentations, and collaboration.",
    skills: ["Communication", "Presentations", "Collaboration"],
    url: "https://www.coursera.org/learn/wharton-communication-skills",
  },
  {
    title: "Power BI learning paths",
    provider: "Microsoft Learn",
    category: "Business tools",
    format: "Learning paths",
    summary: "Find guided learning for connecting, preparing, modeling, and visualizing business data with Power BI.",
    skills: ["Power BI", "Reporting", "Data modeling"],
    url: "https://learn.microsoft.com/training/browse/?products=power-bi",
  },
  {
    title: "Salesforce Trailhead learning catalog",
    provider: "Salesforce",
    category: "Business tools",
    format: "Learning paths",
    summary: "Explore guided modules for CRM, sales operations, customer service, and the Salesforce platform.",
    skills: ["CRM", "Sales operations", "Customer service"],
    url: "https://trailhead.salesforce.com/",
  },
  {
    title: "Professional skills learning resources",
    provider: "IBM SkillsBuild",
    category: "Workplace skills",
    format: "Courses and learning resources",
    summary: "Explore workplace and technical learning resources designed to support career development.",
    skills: ["Workplace skills", "Career development", "Technology"],
    url: "https://skillsbuild.org/",
  },
];

export default function Courses() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");

  const filteredCourses = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    return COURSES.filter((course) => {
      const matchesCategory = category === "All categories" || course.category === category;
      const searchableText = [
        course.title,
        course.provider,
        course.category,
        course.summary,
        ...course.skills,
      ].join(" ").toLowerCase();
      return matchesCategory && (!searchTerm || searchableText.includes(searchTerm));
    });
  }, [category, query]);

  return (
    <div className="courses-page">
      <section className="courses-hero">
        <p className="courses-eyebrow">Career learning</p>
        <h1>Build skills for the work you want</h1>
        <p>
          Explore courses and learning paths for project management, business tools,
          data, marketing, and the skills teams use every day.
        </p>
        <div className="course-controls">
          <div className="field">
            <label className="sr" htmlFor="course-search">Search courses and skills</label>
            <input
              className="input"
              id="course-search"
              type="search"
              placeholder="Search a course, provider, or skill"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="sr" htmlFor="course-category">Filter by skill area</label>
            <select
              className="select"
              id="course-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option>All categories</option>
              {CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="course-results" aria-labelledby="course-results-heading">
        <div className="sec-head">
          <div>
            <h2 id="course-results-heading">Courses and learning paths</h2>
            <p className="note" aria-live="polite">
              {filteredCourses.length} {filteredCourses.length === 1 ? "resource" : "resources"} to explore
            </p>
          </div>
        </div>

        {filteredCourses.length ? (
          <div className="course-grid">
            {filteredCourses.map((course) => (
              <article className="course-card" key={course.title}>
                <div className="course-card-meta">
                  <span className="course-category">{course.category}</span>
                  <span>{course.format}</span>
                </div>
                <p className="course-provider">{course.provider}</p>
                <h3>{course.title}</h3>
                <p className="course-summary">{course.summary}</p>
                <ul className="course-skills" aria-label="Skills covered">
                  {course.skills.map((skill) => <li key={skill}>{skill}</li>)}
                </ul>
                <a className="btn btn-ghost" href={course.url} target="_blank" rel="noreferrer">
                  Visit provider
                  <span className="sr"> for {course.title}</span>
                </a>
              </article>
            ))}
          </div>
        ) : (
          <div className="course-empty" role="status">
            <h3>No matching courses</h3>
            <p>Try a different search or choose another skill area.</p>
          </div>
        )}
      </section>

      <p className="course-disclaimer">
        These resources are provided by independent learning platforms. Course availability,
        pricing, and certificate requirements may change; check each provider for current details and dubem courses are going to be added in the future.
      </p>
    </div>
  );
}