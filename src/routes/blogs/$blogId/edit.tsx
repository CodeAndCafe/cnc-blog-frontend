import { createFileRoute } from '@tanstack/react-router';
import quillSnowCss from 'react-quill-new/dist/quill.snow.css?url';

import { requireAuthGuard } from '@/lib/auth-guard';

import PostEditor from '@/components/posts/PostEditor';

import newPostCss from '@/styles/new-post.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';

export const Route = createFileRoute('/blogs/$blogId/edit')({
  beforeLoad: ({ params }) =>
    requireAuthGuard(`/blogs/${encodeURIComponent(params.blogId)}/edit`),
  head: () => ({
    meta: [
      { title: 'Edit Post | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [
      { rel: 'stylesheet', href: routesExtraCss },
      { rel: 'stylesheet', href: quillSnowCss },
      { rel: 'stylesheet', href: newPostCss },
    ],
  }),
  component: EditPostPage,
});

function EditPostPage() {
  const { blogId } = Route.useParams();
  return <PostEditor mode="edit" blogId={blogId} />;
}
