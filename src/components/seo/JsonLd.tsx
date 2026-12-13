import React from 'react';

export interface IJsonLdProps {
  data:
    | Record<string, unknown>
    | Array<Record<string, unknown>>
    | null
    | undefined;
  id?: string;
}

/**
 * Safely serialize JSON for inline `<script>` embedding, escaping HTML-breaking
 * and JS line-separator characters (`<`, `>`, `&`, U+2028, U+2029).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function JsonLd({ data, id }: IJsonLdProps) {
  if (!data) {
    return null;
  }

  const safeJson = serializeJsonLd(data);

  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}

export default JsonLd;
