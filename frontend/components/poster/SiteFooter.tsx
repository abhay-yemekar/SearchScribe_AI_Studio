import Link from "next/link";
import BrandLogo from "@/components/brand/BrandLogo";

export default function SiteFooter() {
  return (
    <footer className="landing-footer">
      <div>
        <BrandLogo />
        <p>
          A free, noncommercial beta. Drafts are written by AI, so read them and their
          sources before you publish.
        </p>
      </div>
      <nav aria-label="Footer navigation">
        <Link href="/how-it-works">How it works</Link>
        <Link href="/features">Features</Link>
        <Link href="/example">Example</Link>
        <Link href="/privacy">Privacy</Link>
        <a
          href="https://github.com/abhay-yemekar/SearchScribe_AI_Studio"
          target="_blank"
          rel="noreferrer"
        >
          Code on GitHub
        </a>
      </nav>
    </footer>
  );
}
