import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clapperboard, Film, Settings } from "lucide-react";
import BrandLogo from "./BrandLogo";

const APP_VERSION = "3.3.0";

export default function HomeScreenIntro() {
  return (
    <div className="bd-home-shell">
      <header className="bd-home-header" role="banner">
        <Link href="/index.html" className="bd-home-brand" aria-label="BD Studios Apps, beranda">
          <BrandLogo size={48} className="bd-home-logo" />
          <span className="bd-home-brand-copy">
            <strong>BD STUDIOS</strong>
            <span>APPS <small>v{APP_VERSION}</small></span>
          </span>
        </Link>
        <Link href="/setting" className="bd-home-settings" aria-label="Pengaturan" title="Pengaturan">
          <Settings size={21} aria-hidden="true" />
        </Link>
      </header>

      <main className="bd-home-hero" aria-labelledby="home-title">
        <div className="bd-home-orbit bd-home-orbit-one" aria-hidden="true" />
        <div className="bd-home-orbit bd-home-orbit-two" aria-hidden="true" />
        <div className="bd-home-film-art" aria-hidden="true">
          <Film className="bd-home-film-icon" strokeWidth={1.2} />
          <Clapperboard className="bd-home-clapper-icon" strokeWidth={1.3} />
          <Image
            src="/brand/bd-studios-official.png"
            width={180}
            height={180}
            alt=""
            aria-hidden="true"
            priority
            unoptimized
            className="bd-home-mark"
          />
        </div>
        <div className="bd-home-copy">
          <p className="bd-home-kicker">BD STUDIOS · BLITAR</p>
          <h1 id="home-title">BD Studios Apps</h1>
          <p className="bd-home-description">
            Ruang kreatif untuk menyunting video langsung di perangkat Anda.
          </p>
          <Link href="/editor" className="bd-start-button">
            Memulai <ArrowRight size={19} aria-hidden="true" />
          </Link>
          <p className="bd-home-privacy">Media Anda diproses di browser dan tidak disimpan di server.</p>
        </div>
      </main>
    </div>
  );
}
