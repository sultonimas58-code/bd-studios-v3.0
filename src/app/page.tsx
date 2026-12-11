import VideoEditor from "@/components/VideoEditor";
import AboutContact from "@/components/AboutContact";
import Footer from "@/components/Footer";
import HomeScreenIntro from "@/components/HomeScreenIntro";

export default function Home() {
  return (
    <>
      <HomeScreenIntro />
      <section id="video-editor" aria-label="Workspace editor video">
        <VideoEditor />
      </section>
      <AboutContact />
      <Footer />
    </>
  );
}
