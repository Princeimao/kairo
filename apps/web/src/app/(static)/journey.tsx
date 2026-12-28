"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  ArrowUp,
  BatteryFull,
  Check,
  GitPullRequest,
  TrainFront,
  Wifi,
} from "lucide-react";
import { trainWindow } from "./scenery";

const stops = [
  [
    "Prompt",
    "Send a task from your seat.",
    "You’re on a train when a bug report comes in. Passengers are getting two tickets for one booking. Open the repo on your phone and ask Kairo to fix it.",
  ],
  [
    "Run",
    "Let the cloud machine work.",
    "Your laptop stays packed. The agent traces the retry through the API and ticket worker, edits the code and runs the tests in your workspace.",
  ],
  [
    "Review",
    "Review before you arrive.",
    "Kairo opens a pull request. Check the diff on your phone, ask for another change or merge it on GitHub.",
  ],
];

function Phone({ stop }: { stop: number }) {
  return (
    <div className="hand" aria-hidden>
      <Image
        src="/handset.png"
        alt=""
        width={1122}
        height={1402}
        sizes="(max-width: 760px) 92vw, 45vw"
        loading="eager"
      />
      <div className="phone">
        <div className="status">
          {["17:42", "17:46", "17:51"][stop]}
          <Wifi />
          <BatteryFull />
        </div>
        <div className="phone-title">
          <span className="orbit-logo"/>Kairo
        </div>
        <small>rail / booking-service</small>
        <div className="messages">
          <div className="bubble">
            Retries are sending two tickets for one booking. Fix it and add a
            regression test.
          </div>
          <div className="run-log">
            <b>OpenCode</b>
            <span>
              <Check />
              Traced the retry
            </span>
            <span>
              <Check />
              Edited bookings.ts
            </span>
            <span>
              <Check />4 tests passed
            </span>
          </div>
          <div className="patch">
            <GitPullRequest /> <b>#42</b> Fix duplicate tickets
            <div>
              + if (created) &#123;
              <br />+ &nbsp;await queueTicket(booking)
              <br />+ &#125;
            </div>
          </div>
        </div>
        <div className="reply">
          Ask Kairo… <ArrowUp />
        </div>
      </div>
    </div>
  );
}

export function Journey() {
  const section = useRef<HTMLElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const smooth = useRef<Lenis | null>(null);
  const [stop, select] = useState(0);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = section.current!;
    const windowView = trainWindow(scene.current!, image.current!);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({ anchors: true, lerp: 0.11 });
      smooth.current = lenis;
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.from(".intro > *", {
        y: 23,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: "power3.out",
      });
      gsap.to(".express", {
        scale: 1.15,
        transformOrigin: "80% 64%",
        ease: "none",
        scrollTrigger: {
          trigger: "#top",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.utils
        .toArray<HTMLElement>(".spread h2, .sample, .template")
        .forEach((target) => {
          gsap.from(target, {
            y: 45,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: target, start: "top 94%" },
          });
        });
      const observer = new ResizeObserver(() => ScrollTrigger.refresh());
      observer.observe(document.querySelector(".landing")!);
      return () => {
        observer.disconnect();
        gsap.ticker.remove(tick);
        lenis.destroy();
        smooth.current = null;
      };
    });
    media.add(
      "(prefers-reduced-motion: no-preference) and (min-height: 630px), (prefers-reduced-motion: no-preference) and (min-width: 900px) and (min-height: 540px)",
      () => {
        const frames = { position: 0 };
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
            invalidateOnRefresh: true,
          },
          onUpdate: () => {
            const p = frames.position;
            windowView?.seek(p);
            select(p < 0.32 ? 0 : p < 0.7 ? 1 : 2);
          },
        });
        timeline
          .to(frames, { position: 1, duration: 1 }, 0)
          .to(".travel-line", { scaleX: 1, duration: 1 }, 0)
          .fromTo(
            ".hand",
            { rotate: -6, xPercent: 6, yPercent: 10 },
            {
              rotate: 2,
              xPercent: -5,
              yPercent: 1,
              duration: 0.46,
              ease: "sine.inOut",
            },
            0,
          )
          .to(
            ".hand",
            {
              rotate: -3,
              xPercent: 0,
              yPercent: 3,
              duration: 0.54,
              ease: "sine.inOut",
            },
            0.46,
          )
          .from(
            ".run-log > *",
            { opacity: 0, y: 8, duration: 0.06, stagger: 0.07 },
            0.32,
          )
          .to(
            ".messages",
            {
              y: () => -el.querySelector<HTMLElement>(".bubble")!.offsetHeight,
              duration: 0.09,
            },
            0.63,
          )
          .from(".patch", { opacity: 0, y: 14, duration: 0.1 }, 0.7);
        gsap.from(".hand", {
          y: "65%",
          opacity: 0,
          ease: "power1.out",
          scrollTrigger: {
            trigger: el,
            start: "top 80%",
            end: "top 12%",
            scrub: true,
          },
        });
      },
    );
    return () => {
      media.revert();
      windowView?.destroy();
    };
  }, []);

  function visit(i: number) {
    const el = section.current!;
    const travel = el.offsetHeight - window.innerHeight;
    if (
      !smooth.current ||
      getComputedStyle(el.firstElementChild!).position !== "sticky"
    ) {
      select(i);
      return;
    }
    smooth.current.scrollTo(
      window.scrollY +
        el.getBoundingClientRect().top +
        travel * [0.18, 0.57, 0.93][i],
      { duration: 0.8 },
    );
  }
  return (
    <section
      id="workflow"
      ref={section}
      data-stop={stop}
      aria-label="A coding task on the train"
    >
      <div className="carriage">
        <div className="view">
          <Image
            ref={image}
            src="/lakeside.png"
            fill
            alt="Snowy peaks give way to a lakeside city at sunset."
            sizes="2100px"
            loading="eager"
          />
          <canvas ref={scene} aria-hidden />
          <Phone stop={stop} />
        </div>
        <div className="narrative">
          <div className="trip">
            <TrainFront size={20} /> On the move <span>0{stop + 1} / 03</span>
          </div>
          <div className="route">
            <div className="travel-line" />
            {stops.map(([label], i) => (
              <button
                key={label}
                aria-pressed={stop === i}
                onClick={() => visit(i)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="story-text" aria-live="polite">
            {stops.map(([label, title, text], i) => (
              <article key={label} aria-hidden={i !== stop}>
                <h2>{title}</h2>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
