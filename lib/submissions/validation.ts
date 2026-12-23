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
  if (/[\s\\\x00-\x1f\x7f]/.test(input)) return "Enter a URL without spaces or control characters.";
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return "Enter a valid HTTPS URL.";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "Enter a valid HTTPS URL without embedded credentials.";
  const host = url.hostname;
  const path = url.pathname.split("/").filter(Boolean);
  if (key === "demoUrl") return host.includes(".") ? undefined : "Enter a live demo URL with a public hostname.";
  if (url.port) return "Use the provider's standard HTTPS address.";
  if (key === "githubUrl") {
    return ["github.com", "www.github.com"].includes(host) && path.length === 2
      ? undefined : "Enter a direct GitHub repository link (owner/repository).";
  }
  if (key === "youtubeUrl") {
    const id = host === "youtu.be" && path.length === 1 ? path[0]
      : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)
        ? url.pathname === "/watch" ? url.searchParams.get("v")
          : path.length === 2 && ["shorts", "live", "embed"].includes(path[0]) ? path[1] : null
        : null;
    return id && /^[\w-]{11}$/.test(id) ? undefined : "Enter a valid YouTube video link.";
  }
  const validDrive = host === "drive.google.com" && (
    (path[0] === "file" && path[1] === "d" && !!path[2]) ||
    (path[0] === "drive" && (path[1] === "folders" && !!path[2] ||
      path[1] === "u" && !!path[2] && path[3] === "folders" && !!path[4])) ||
    (url.pathname === "/open" && !!url.searchParams.get("id"))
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
