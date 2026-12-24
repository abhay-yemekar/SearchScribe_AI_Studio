import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SitePage from "@/components/poster/SitePage";
import { AVAILABLE, NEXT } from "@/lib/feature-status";
// Imported, so a new picture gets a new address and no cache shows the old one.
import edit from "./pictures/edit.webp";
import post from "./pictures/post.webp";
import question from "./pictures/question.webp";
import topic from "./pictures/topic.webp";

export const metadata: Metadata = {
  title: "How it works | SearchScribe",
  description:
    "Give SearchScribe a topic, answer three questions, check the draft beside its sources, and download the post.",
  alternates: { canonical: "/how-it-works" },
};

const STEPS = [
  {
    title: "Give it a topic",
    text: "One line is enough. If a place or a name could mean two things, it asks you before it writes.",
    image: topic,
    height: 653,
    alt: "The workspace asks “What's your next post about?”, with the buttons Start with my story and Quick draft.",
  },
  {
    title: "Tell your part",
    text: "Three short questions about what you did, paid and got wrong. Type or speak, in English, Hindi or Hinglish. Skip any of them, or choose a quick draft and skip them all.",
    image: question,
    height: 1033,
    alt: "A question on a yellow page, with a box for the answer and a Speak instead button.",
  },
  {
    title: "It reads, then writes",
    text: "It searches the web and official sites, reads whole pages, and writes from the parts that fit your topic. Numbers such as [S1] point to the source. It can still get things wrong, which is why the sources sit beside the post.",
    image: post,
    height: 1000,
    alt: "A finished post on the left, and its list of sources on the right.",
  },
  {
    title: "You finish it",
    text: "Change any line, try a rewrite, add photos with their credit, and download HTML or Markdown. Every saved version stays, so you can always go back.",
    image: edit,
    height: 1000,
    alt: "The same post being edited, with its photos and versions one tab away.",
  },
];

export default function HowItWorksPage() {
  return (
    <SitePage>
      <section className="site-head">
        <h1 className="poster-title">From a topic to a post</h1>
        <p>
          SearchScribe does the reading and the first draft. The story and the last look
          are yours.{" "}
          <Link href="/example" className="poster-link">
            Read a real draft
          </Link>
        </p>
      </section>
      <ol className="site-steps">
        {STEPS.map(({ title, text, image, alt, height }) => (
          <li key={title}>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
            <figure>
              <Image
                src={image}
                alt={alt}
                width={1600}
                height={height}
                sizes="(min-width: 900px) 58vw, 100vw"
              />
            </figure>
          </li>
        ))}
      </ol>
      <section id="today" className="site-list is-sky" aria-labelledby="today-title">
        <h2 id="today-title">Works today</h2>
        <dl>
          {AVAILABLE.map(({ name, detail }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section id="next" className="site-list" aria-labelledby="next-title">
        <h2 id="next-title">Coming next</h2>
        <dl>
          {NEXT.map(({ name, detail }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </SitePage>
  );
}
