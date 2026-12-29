export function commonsGif(url: unknown): url is string {
  return typeof url === 'string' && url.length < 2048 && /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/[^/?#]+\.gif$/i.test(url);
}

export function imageAttachment(url: unknown): url is string {
  return commonsGif(url) || (typeof url === 'string' && url.length <= 2000000 && /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(url));
}
