export interface OpenGraphOptions {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  siteName?: string;
  type?: string;
}

const DEFAULT_SEO = {
  title: 'Portaleap — Modern E-Signature & Document Workspace Platform',
  description: 'Upload, customize, send, and electronically sign contracts with military-grade security, instant tracking, and 100% editable templates.',
  image: typeof window !== 'undefined' ? `${window.location.origin}/lib/logo.png` : '/lib/logo.png',
  siteName: 'Portaleap',
  type: 'website'
};

/**
 * Dynamically updates document head meta tags (Title, Open Graph, Twitter Cards)
 */
export function updateOpenGraph(options: OpenGraphOptions = {}) {
  if (typeof document === 'undefined') return;

  const title = options.title || DEFAULT_SEO.title;
  const description = options.description || DEFAULT_SEO.description;
  const image = options.image || DEFAULT_SEO.image;
  const url = options.url || window.location.href;
  const siteName = options.siteName || DEFAULT_SEO.siteName;
  const type = options.type || DEFAULT_SEO.type;

  // Update Page Title
  document.title = title;

  // Helper to set or create meta element
  const setMetaTag = (selector: string, attrName: string, attrValue: string, content: string) => {
    let element = document.querySelector(selector) as HTMLMetaElement | null;
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attrName, attrValue);
      document.head.appendChild(element);
    }
    element.setAttribute('content', content);
  };

  // Standard Meta Tags
  setMetaTag('meta[name="description"]', 'name', 'description', description);

  // Open Graph Meta Tags (Facebook, WhatsApp, LinkedIn, Slack, iMessage)
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', image);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', url);
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', siteName);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', type);

  // Twitter Card Meta Tags
  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', image);
}

/**
 * Specifically updates Open Graph tags for client signing & viewing links
 * Displays document name & thumbnail/logo when link is shared in chats or social media
 */
export function setSigningDocumentSEO(docTitle: string, customLogoUrl?: string, clientEmail?: string) {
  const title = `Sign Document: ${docTitle} | Portaleap`;
  const description = clientEmail 
    ? `Action Required: Please review and electronically sign "${docTitle}" delivered to ${clientEmail}.`
    : `Please review and electronically sign "${docTitle}" securely via Portaleap.`;
  
  const image = customLogoUrl || `${window.location.origin}/lib/logo.png`;
  const url = window.location.href;

  updateOpenGraph({
    title,
    description,
    image,
    url
  });
}

/**
 * Resets Open Graph tags back to default website branding
 */
export function resetOpenGraph() {
  updateOpenGraph(DEFAULT_SEO);
}
