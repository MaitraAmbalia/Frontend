"use client";
import React, { useRef, useLayoutEffect, useState, useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./OrganizersSection.module.scss";
import Starfield from "@/components/ui/Starfield/Starfield";
import {
  LinkedInIcon,
  GithubIcon,
  TwitterIcon,
} from "@/components/ui/Icons/Icons";

gsap.registerPlugin(ScrollTrigger);

interface Organizer {
  id: number;
  name: string;
  role: string;
  image: string;
  imagePosition?: string;
  imageScale?: number;
  bio?: string;
  socials?: {
    linkedin?: string;
    github?: string;
    twitter?: string;
  };
}

interface OrganizerCategory {
  id: string;
  title: string;
  /** Set to true once confirmed members for the current edition are ready to display. */
  isAnnounced?: boolean;
  members: Organizer[];
}

const initialCategories: OrganizerCategory[] = [
  {
    id: "faculty",
    title: "Faculty",
    isAnnounced: true,
    members: [
      {
        id: 1,
        name: "Dr. Rupal Kapdi",
        role: "Faculty",
        image: "/TeamPhotos/Faculties/RK.jpg",
        bio: "",
        socials: {
          linkedin: "https://in.linkedin.com/in/dr-rupal-kapdi-474620256",
        },
      },
      {
        id: 2,
        name: "Dr. Tejal Upadhyay",
        role: "Faculty",
        image: "/TeamPhotos/Faculties/TU.jpg",
        bio: "",
        socials: {
          linkedin: "https://in.linkedin.com/in/tejal-upadhyay-0a115b20",
        },
      },
      {
        id: 3,
        name: "Dr. Tarjni Vyas",
        role: "Faculty",
        image: "/TeamPhotos/Faculties/TV.jpg",
        bio: "",
        socials: {
          linkedin: "https://in.linkedin.com/in/tarjni-vyas-12699b28",
        },
      },
      {
        id: 4,
        name: "Dr. Sapan Mankad",
        role: "Faculty",
        image: "/TeamPhotos/Faculties/SM.jpg",
        bio: "",
        socials: {
          linkedin: "https://in.linkedin.com/in/sapan-h-mankad-4815601a",
        },
      },
      {
        id: 5,
        name: "Dr. Ashwin Verma",
        role: "Faculty",
        image: "/TeamPhotos/Faculties/ashwin-verma.jpg",
        bio: "",
        socials: {
          linkedin: "https://www.linkedin.com/in/ashwin-verma-8809a180/",
        },
      },
    ],
  },
  {
    id: "webdev-team",
    title: "Web Dev Team",
    isAnnounced: true,
    members: [
      {
        id: 1,
        name: "Jaimin Parmar",
        role: "",
        image: "/TeamPhotos/2027/optimized/jaimin-parmar.webp",
        socials: {
          github: "https://github.com/Jaimin2687",
          linkedin: "https://www.linkedin.com/in/jaimin-parmar-a4a62a332/",
        },
      },
      {
        id: 2,
        name: "Devak Desai",
        role: "",
        image: "/TeamPhotos/2027/optimized/devak-desai.webp",
        socials: {
          github: "https://github.com/devakdesai7",
          linkedin: "https://linkedin.com/in/devak-desai/",
        },
      },
      {
        id: 3,
        name: "Shail Shah",
        role: "",
        image: "/TeamPhotos/2027/optimized/shail-shah.webp",
        socials: {
          github: "https://github.com/shail-23-ui",
          linkedin: "https://www.linkedin.com/in/shail-shah-09b851375/",
        },
      },
      {
        id: 4,
        name: "Taher Sadabarwala",
        role: "",
        image: "/TeamPhotos/2027/optimized/taher-sadabarwala.webp",
        imagePosition: "50% 20%",
        socials: {
          github: "https://github.com/Taher-1230",
          linkedin: "https://www.linkedin.com/in/taher-sadabarwala-1012b7319/",
        },
      },
      {
        id: 5,
        name: "Shlok Vaishnav",
        role: "",
        image: "/TeamPhotos/2027/optimized/shlok-vaishnav.webp",
        imagePosition: "50% 22%",
        socials: {
          github: "https://github.com/shlokkvaishnav",
          linkedin: "https://www.linkedin.com/in/shlok-vaishnav/",
        },
      },
      {
        id: 6,
        name: "Deepam Raval",
        role: "",
        image: "/TeamPhotos/2027/optimized/deepam-raval.webp",
        imagePosition: "50% 8%",
        imageScale: 1.2,
        socials: {
          github: "https://github.com/DeepamRaval",
          linkedin: "https://www.linkedin.com/in/deepam-raval/",
        },
      },
    ],
  },
  {
    id: "sponsorship-team",
    title: "Sponsorship Team",
    isAnnounced: true,
    members: [
      {
        id: 1,
        name: "Maitra Ambalia",
        role: "",
        image: "/TeamPhotos/2027/optimized/maitra-ambalia.webp",
        socials: {
          github: "https://github.com/MaitraAmbalia",
          linkedin: "https://www.linkedin.com/in/maitra-ambalia/",
        },
      },
      {
        id: 2,
        name: "Vraj Prajapati",
        role: "",
        image: "/TeamPhotos/2027/optimized/vraj-prajapati.webp",
        socials: {
          github: "https://github.com/VrajPrajapati6",
          linkedin: "https://www.linkedin.com/in/vraj-prajapati-47694832a/",
        },
      },
      {
        id: 3,
        name: "Khush Pithva",
        role: "",
        image: "/TeamPhotos/2027/optimized/khush-pithva.webp",
        imagePosition: "50% 20%",
        imageScale: 2,
        socials: {
          github: "https://github.com/pithva007",
          linkedin: "https://www.linkedin.com/in/khush-pithva-373465323/",
        },
      },
      {
        id: 4,
        name: "Shlok Vaishnav",
        role: "",
        image: "/TeamPhotos/2027/optimized/shlok-vaishnav.webp",
        imagePosition: "50% 22%",
        socials: {
          github: "https://github.com/shlokkvaishnav",
          linkedin: "https://www.linkedin.com/in/shlok-vaishnav/",
        },
      },
      {
        id: 5,
        name: "Tirth Patel",
        role: "",
        image: "/TeamPhotos/2027/optimized/tirth-patel.webp",
        socials: {
          github: "https://github.com/tirth1356",
          linkedin: "https://www.linkedin.com/in/tirth1356/",
        },
      },
      {
        id: 6,
        name: "Divy Mevada",
        role: "",
        image: "/TeamPhotos/2027/optimized/divy-mevada.webp",
        imagePosition: "50% 35%",
        socials: {
          github: "https://github.com/divy-mevada",
          linkedin: "https://www.linkedin.com/in/divymevada/",
        },
      },
    ],
  },
  {
    id: "graphic-and-creative",
    title: "Graphic and Creative",
    isAnnounced: true,
    members: [
      {
        id: 1,
        name: "Harvi Patel",
        role: "",
        image: "/TeamPhotos/2027/optimized/harvi-patel.webp",
        socials: {
          github: "https://github.com/harvi2507",
          linkedin: "https://www.linkedin.com/in/harvi-patel-710a16337/",
        },
      },
      {
        id: 2,
        name: "Fery Patel",
        role: "",
        image: "/TeamPhotos/2027/optimized/fery-patel.webp",
        socials: {
          github: "https://github.com/ferypatel1028-dev",
          linkedin: "https://www.linkedin.com/in/fery-patel-a8a600366",
        },
      },
      {
        id: 3,
        name: "Hasti Vaghela",
        role: "",
        image: "/TeamPhotos/2027/optimized/hasti-vaghela.webp",
        socials: {
          github: "https://github.com/Hastiv01",
          linkedin: "https://linkedin.com/in/hasti-vaghela-32942532a",
        },
      },
      {
        id: 4,
        name: "Princy Patel",
        role: "",
        image: "/TeamPhotos/2027/optimized/princy-patel.webp",
        socials: {
          github: "https://github.com/princySpatel",
          linkedin: "https://www.linkedin.com/in/princy-patel-6368b036b/",
        },
      },
      {
        id: 5,
        name: "Radha Popat",
        role: "",
        image: "/TeamPhotos/2027/optimized/radha-popat.webp",
        imagePosition: "50% 8%",
        socials: {
          github: "https://github.com/RadhaPopat",
          linkedin: "https://www.linkedin.com/in/radha-popat-06954131a/",
        },
      },
      {
        id: 6,
        name: "Sanskriti Thapa",
        role: "",
        image: "/TeamPhotos/2027/optimized/sanskriti-thapa.webp",
        socials: {
          github: "https://github.com/sanskriti26thapa",
          linkedin: "https://www.linkedin.com/in/sanskriti-thapa-a091073b6",
        },
      },
    ],
  },
  {
    id: "organizing-committee",
    title: "Organizing Committee",
    isAnnounced: true,
    members: [
      {
        id: 1,
        name: "Prit Zalavadiya",
        role: "",
        image: "/TeamPhotos/2027/optimized/prit-zalavadiya.webp",
        socials: {
          github: "https://github.com/prit-zalavadiya-78",
          linkedin: "https://linkedin.com/in/prit-zalavadiya/",
        },
      },
      {
        id: 2,
        name: "Dhruv Lakhani",
        role: "",
        image: "/TeamPhotos/2027/optimized/dhruv-lakhani.webp",
        socials: {
          github: "https://github.com/Dhruvlakhani94",
          linkedin: "https://www.linkedin.com/in/dhruv-lakhani-b45075318/",
        },
      },
      {
        id: 3,
        name: "Dev Kotadiya",
        role: "",
        image: "/TeamPhotos/2027/optimized/dev-kotadiya.webp",
        socials: {
          github: "https://github.com/devkotadiya",
          linkedin: "https://www.linkedin.com/in/dev-kotadiya-726074318/",
        },
      },
      {
        id: 4,
        name: "Kiah Mandaliya",
        role: "",
        image: "/TeamPhotos/2027/optimized/kiah-mandaliya.webp",
        socials: {
          github: "https://github.com/kiahcodes",
          linkedin: "https://www.linkedin.com/in/kiah-mandaliya/",
        },
      },
      {
        id: 5,
        name: "Divy Mevada",
        role: "",
        image: "/TeamPhotos/2027/optimized/divy-mevada.webp",
        imagePosition: "50% 35%",
        socials: {
          github: "https://github.com/divy-mevada",
          linkedin: "https://www.linkedin.com/in/divymevada/",
        },
      },
      {
        id: 6,
        name: "Tanishk Joshi",
        role: "",
        image: "/TeamPhotos/2027/optimized/tanishk-joshi.webp",
        socials: {
          github: "https://github.com/TanishkJoshi",
          linkedin: "https://www.linkedin.com/in/tanishk-joshi/",
        },
      },
    ],
  },
];

const NEUTRAL_AVATAR_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#1e293b"/><circle cx="60" cy="44" r="20" fill="#64748b"/><path d="M24 106c0-19.9 16.1-36 36-36s36 16.1 36 36" fill="#64748b"/></svg>',
  );

// Fisher-Yates Shuffle Algorithm
const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export default function OrganizersSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [categories, setCategories] =
    useState<OrganizerCategory[]>(initialCategories);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // Shuffle faculty members on mount while preserving exact supplied order for 2027 student teams
    const shuffledCategories = initialCategories.map((cat) => ({
      ...cat,
      members:
        cat.id === "faculty" && cat.isAnnounced && cat.members.length > 1
          ? shuffleArray(cat.members)
          : cat.members,
    }));
    setCategories(shuffledCategories);
    setIsMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!isMounted) return;

    const ctx = gsap.context(() => {
      // Animate Main Title
      gsap.fromTo(
        `.${styles.title}`,
        { y: -50, opacity: 0, scale: 0.9 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1.2,
          ease: "elastic.out(1, 0.5)",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
          },
        },
      );

      // Iterate over each category section to apply animations
      categories.forEach((category) => {
        const triggerSelector = `#category-${category.id}`;

        // Animate Category Title
        gsap.fromTo(
          `${triggerSelector} .${styles.categoryTitle}`,
          { opacity: 0, x: -30 },
          {
            opacity: 1,
            x: 0,
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: triggerSelector,
              start: "top 85%",
            },
          },
        );

        // Animate Cards within announced categories that have members
        if (category.isAnnounced && category.members.length > 0) {
          gsap.fromTo(
            `${triggerSelector} .${styles.card}`,
            {
              y: 50,
              opacity: 0,
              scale: 0.9,
            },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 0.6,
              stagger: 0.1,
              ease: "back.out(1.5)",
              scrollTrigger: {
                trigger: triggerSelector,
                start: "top 80%",
              },
            },
          );
        }
      });

      // Background subtle movement
      gsap.to(`.${styles.bgDecoration}`, {
        y: -100,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [isMounted, categories]);

  if (!isMounted) {
    return (
      <section
        ref={sectionRef}
        className={styles.section}
        style={{ minHeight: "100vh" }}
      />
    );
  }

  return (
    <section ref={sectionRef} className={styles.section}>
      <div className={styles.bgDecoration} />
      <Starfield className={styles.starfield} />

      <h1 className={styles.title}>Meet the Team</h1>

      {categories.map((category) => {
        const showMembers = Boolean(
          category.isAnnounced && category.members.length > 0,
        );

        return (
          <div
            key={category.id}
            id={`category-${category.id}`}
            className={styles.categorySection}
          >
            <h2 className={styles.categoryTitle}>{category.title}</h2>
            {showMembers ? (
              <div className={styles.grid}>
                {category.members.map((member) => (
                  <div key={member.id} className={styles.card}>
                    <div className={styles.imageWrapper}>
                      <img
                        src={member.image}
                        alt={member.name}
                        width={120}
                        height={120}
                        decoding="async"
                        style={{
                          objectPosition: member.imagePosition,
                          scale: member.imageScale,
                          translate: member.imageScale ? "-9% 4%" : undefined,
                        }}
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallbackApplied) return;
                          e.currentTarget.dataset.fallbackApplied = "true";
                          e.currentTarget.src = NEUTRAL_AVATAR_PLACEHOLDER;
                        }}
                      />
                    </div>
                    <h3 className={styles.name}>{member.name}</h3>
                    {member.role && <p className={styles.role}>{member.role}</p>}
                    {member.bio && <p className={styles.bio}>{member.bio}</p>}

                    <div className={styles.socials}>
                      {member.socials?.github && (
                        <a
                          href={member.socials.github}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.name} on GitHub`}
                        >
                          <GithubIcon aria-hidden="true" />
                        </a>
                      )}
                      {member.socials?.linkedin && (
                        <a
                          href={member.socials.linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.name} on LinkedIn`}
                        >
                          <LinkedInIcon aria-hidden="true" />
                        </a>
                      )}
                      {member.socials?.twitter && (
                        <a
                          href={member.socials.twitter}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.name} on Twitter`}
                        >
                          <TwitterIcon aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.placeholderCard}>
                <h3 className={styles.placeholderTitle}>TO BE ANNOUNCED</h3>
                <p className={styles.placeholderSubtitle}>
                  Our HackAMined 2.0 — 2027 team will be revealed soon.
                </p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
