import { PlatformType, PlatformHandler } from "../types/editor";
import { TwitterHandler } from "./twitterHandler";
import { RedditHandler } from "./redditHandler";
import { DefaultHandler } from "./defaultHandler";

export function createHandler(platform: PlatformType): PlatformHandler {
  switch (platform) {
    case "twitter":
      return new TwitterHandler();
    case "reddit":
      return new RedditHandler();
    default:
      return new DefaultHandler();
  }
}

export function detectPlatform(element: HTMLElement): PlatformType {
  const hostname = window.location.hostname;

  if (hostname.includes("twitter.com") || hostname.includes("x.com")) {
    return "twitter";
  }
  if (hostname.includes("reddit.com")) {
    return "reddit";
  }
  if (hostname.includes("chat.openai.com")) {
    return "chatgpt";
  }
  if (hostname.includes("gemini")) {
    return "gemini";
  }
  if (hostname.includes("claude.ai")) {
    return "claude";
  }

  return "default";
}
