import { email, github, linkedin } from '../data/profile';

export function Footer() {
  return (
    <footer className="footer on-meadow">
      <div className="wrap">
      <span>Rafhael Malabanan, Angeles, Philippines</span>
      <span className="links">
        <a href={github}>GitHub</a>
        <a href={linkedin}>LinkedIn</a>
        <a href={`mailto:${email}`}>Email</a>
      </span>
      </div>
    </footer>
  );
}
