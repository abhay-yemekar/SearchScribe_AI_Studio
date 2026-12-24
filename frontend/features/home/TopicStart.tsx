"use client";

import { useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/features/auth/useSession";
import { forgetTopic, keepTopic } from "@/lib/kept-topic";

/** The first step on the home page: the topic goes with the writer into the workspace. */
export default function TopicStart() {
  const router = useRouter();
  const { user } = useSession({ publicView: true });
  const field = useRef<HTMLInputElement>(null);

  function start(event: FormEvent) {
    event.preventDefault();
    const topic = field.current?.value.trim();
    if (topic) keepTopic(topic);
    else forgetTopic();
    router.push(user ? "/dashboard" : "/login?mode=signup");
  }

  return (
    // Before the scripts load, the form still opens the sign-up page. The topic field has no
    // name, so the topic never ends up in an address.
    <form className="landing-topic" action="/login" onSubmit={start}>
      <input type="hidden" name="mode" value="signup" />
      <label htmlFor="landing-topic">What&apos;s your next post about?</label>
      <div>
        <input
          ref={field}
          id="landing-topic"
          className="poster-input"
          maxLength={500}
          autoComplete="off"
          placeholder="A weekend in Munnar"
        />
        <button type="submit" className="poster-button">
          Start writing
        </button>
      </div>
    </form>
  );
}
