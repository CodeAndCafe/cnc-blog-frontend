import { createFileRoute, redirect } from '@tanstack/react-router';
import quillSnowCss from 'react-quill-new/dist/quill.snow.css?url';

import { requireAuthGuard } from '@/lib/auth-guard';

import PostEditor from '@/components/posts/PostEditor';

import newPostCss from '@/styles/new-post.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';

type NewPostSearch = {
  edit?: string;
};

export const Route = createFileRoute('/new-post')({
  validateSearch: (search: Record<string, unknown>): NewPostSearch => ({
    edit:
      typeof search.edit === 'string' && search.edit.trim()
        ? search.edit.trim()
        : undefined,
  }),
  beforeLoad: async ({ search }) => {
    const editRef = search.edit?.trim();
    if (editRef) {
      await requireAuthGuard(`/blogs/${encodeURIComponent(editRef)}/edit`);
      throw redirect({
        to: '/blogs/$blogId/edit',
        params: { blogId: editRef },
        replace: true,
      });
    }
    await requireAuthGuard('/new-post');
  },
  head: () => ({
    meta: [
      { title: 'New Post | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [
      { rel: 'stylesheet', href: routesExtraCss },
      { rel: 'stylesheet', href: quillSnowCss },
      { rel: 'stylesheet', href: newPostCss },
    ],
  }),
  component: NewPostPage,
});

function NewPostPage() {
  return <PostEditor mode="create" />;
}
