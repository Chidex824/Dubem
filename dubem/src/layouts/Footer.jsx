import { Link } from "../navigation/router-compat.jsx";

export default function Footer() {
  const whatsappChannelUrl = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL?.trim();

  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link className="logo" to="/"><i>D</i>Dubem</Link>
          <p>Find verified opportunities and build the skills to move your career forward.</p>
          <strong>Never pay to get a job.</strong>
        </div>

        <nav className="footer-links" aria-label="Footer">
          <div className="footer-column">
            <h2>Explore</h2>
            <ul>
              <li><Link to="/opportunities">All opportunities</Link></li>
              <li><Link to="/jobs">Jobs</Link></li>
              <li><Link to="/internships">Internships</Link></li>
              <li><Link to="/courses">Courses &amp; skills</Link></li>
            </ul>
          </div>
          <div className="footer-column">
            <h2>For organizations</h2>
            <ul>
              <li><Link to="/for-organizations">For employers</Link></li>
              <li><Link to="/post">Post an opportunity</Link></li>
            </ul>
          </div>
          <div className="footer-column">
            <h2>Dubem</h2>
            <ul>
              <li><Link to="/how-it-works">How it works</Link></li>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li>
                {whatsappChannelUrl
                  ? <a href={whatsappChannelUrl} target="_blank" rel="noopener noreferrer">WhatsApp channel</a>
                  : <span className="footer-link-muted">WhatsApp channel</span>}
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="footer-bottom">
        <span>&copy; {new Date().getFullYear()} Dubem.com</span>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}