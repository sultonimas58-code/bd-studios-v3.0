import Link from "next/link";
import { Settings } from "lucide-react";
import BrandLogo from "./BrandLogo";

const APP_VERSION = "3.4";

export default function HomeScreenIntro() {
  return (
    <div className="bd-home-shell">
      <header className="bd-home-header" role="banner">
        <Link href="/" className="bd-home-brand" aria-label="BD Studios, beranda">
          <BrandLogo size={44} className="bd-home-logo" />
          <span className="bd-home-brand-copy">
            <strong>BD Studios</strong>
            <small>v{APP_VERSION}</small>
          </span>
        </Link>
        <Link href="/setting" className="bd-home-settings" aria-label="Pengaturan" title="Pengaturan">
          <Settings size={21} aria-hidden="true" />
        </Link>
      </header>

      <main className="bd-home-hero" aria-label="Mulai menyunting video">
        <Link href="/editor" className="bd-start-button">
          MULAI
        </Link>
      </main>
    </div>
  );
}
