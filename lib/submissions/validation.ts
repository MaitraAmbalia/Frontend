import type { ProjectLinks } from "@/types/submission";

export const emptyLinks: ProjectLinks = {
  youtubeUrl: "", githubUrl: "", demoUrl: "", driveUrl: "",
};

export const linkFields = [
  { key: "youtubeUrl", label: "YouTube video", placeholder: "https://youtu.be/...", help: "A video demonstrating your project." },
  { key: "githubUrl", label: "GitHub repository", placeholder: "https://github.com/owner/repository", help: "The repository containing your project's source code." },
  { key: "demoUrl", label: "Live demo", placeholder: "https://your-project.example.com", help: "A working, accessible demonstration of the project." },
  { key: "driveUrl", label: "Google Drive link", placeholder: "https://drive.google.com/...", help: "A file or folder shared with the judges." },
] as const satisfies readonly { key: keyof ProjectLinks; label: string; placeholder: string; help: string }[];

export type LinkErrors = Partial<Record<keyof ProjectLinks, string>>;

export function normalizeLinks(links: ProjectLinks): ProjectLinks {
  return {
    youtubeUrl: links.youtubeUrl.trim(),
    githubUrl: links.githubUrl.trim(),
    demoUrl: links.demoUrl.trim(),
    driveUrl: links.driveUrl.trim(),
  };
}

export function validateLink(key: keyof ProjectLinks, value: string): string | undefined {
  const input = value.trim();
  if (!input) return "This link is required.";
  if (input.length > 2048) return "Use a link with no more than 2,048 characters.";
  if (!/^https:\/\/[^/]/i.test(input)) return "Enter a valid HTTPS URL.";
  if (/[\s\\\x00-\x1f]/.test(input)) return "Enter a URL without spaces or control characters.";
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return "Enter a valid HTTPS URL.";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "Enter a valid HTTPS URL without embedded credentials.";
  const host = url.hostname;
  const path = url.pathname;
  if (key === "demoUrl") return host.includes(".") ? undefined : "Enter a live demo URL with a public hostname.";
  if (url.port) return "Use the provider's standard HTTPS address.";
  if (key === "githubUrl") {
    return ["github.com", "www.github.com"].includes(host) && /^\/[A-Za-z0-9-]+\/[\w.-]+\/?$/.test(path)
      ? undefined : "Enter a direct GitHub repository link (owner/repository).";
  }
  if (key === "youtubeUrl") {
    const validYouTube = host === "youtu.be"
      ? /^\/[\w-]{11}\/?$/.test(path)
      : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host) &&
        ((path === "/watch" && /^[\w-]{11}$/.test(url.searchParams.get("v") || "")) ||
          /^\/(shorts|live|embed)\/[\w-]{11}\/?$/.test(path));
    return validYouTube ? undefined : "Enter a valid YouTube video link.";
  }
  const validDrive = host === "drive.google.com" && (
    /^\/file\/d\/[\w-]+(\/(view|preview))?\/?$/.test(path) ||
    /^\/drive\/(u\/\d+\/)?folders\/[\w-]+\/?$/.test(path) ||
    (path === "/open" && /^[\w-]+$/.test(url.searchParams.get("id") || ""))
  );
  return validDrive ? undefined : "Enter a Google Drive file or folder link.";
}

export function validateLinks(links: ProjectLinks): LinkErrors {
  const errors: LinkErrors = {};
  for (const field of linkFields) {
    const error = validateLink(field.key, links[field.key]);
    if (error) errors[field.key] = error;
  }
  return errors;
}
