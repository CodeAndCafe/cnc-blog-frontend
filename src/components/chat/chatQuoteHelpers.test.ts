import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildChatReplyPreview,
  computeSwipeQuoteOffset,
  escapeAttributeSelectorValue,
  getReplyPreviewSummary,
  isPreviewableChatImageFile,
  isPreviewableChatVideoFile,
  resolveReplySenderDisplayName,
  shouldAllowSwipeToQuote,
  SWIPE_LEFT_EDGE_GUARD_PX,
  SWIPE_QUOTE_MAX_OFFSET_PX,
  SWIPE_QUOTE_THRESHOLD_PX,
} from '@/components/chat/chatQuoteHelpers';

import type {
  IChatConversation,
  IChatMessage,
  IChatReplyPreview,
  IChatUserDirectory,
} from '@/types/model/chat';

const mockT = (key: string, options?: Record<string, unknown>): string => {
  const dict: Record<string, string> = {
    'chat.stickerPreview': 'Sticker',
    'chat.stickerPreviewWithLabel': `Sticker: ${String(options?.label ?? '')}`,
    'chat.quotedPhotoLabel': 'Photo',
    'chat.quotedPhotosCount': `${String(options?.count ?? '')} photos`,
    'chat.quotedVideoLabel': 'Video',
    'chat.quotedVideosCount': `${String(options?.count ?? '')} videos`,
    'chat.quotedFileLabel': 'Attachment',
    'chat.quotedFilesCount': `${String(options?.count ?? '')} files`,
    'chat.quotedMessageFallback': 'Message',
  };
  return dict[key] ?? key;
};

const alice: IChatUserDirectory = {
  id: 'user-alice',
  username: 'alice',
  fullName: 'Alice Nguyen',
  avatarUrl: '/avatar/alice.png',
  nickname: null,
};

const groupConv: Pick<IChatConversation, 'kind' | 'members'> = {
  kind: 'group',
  members: [
    {
      ...alice,
      role: 'member',
      nickname: 'Alice Dev',
    },
  ],
};

function makeMessage(overrides: Partial<IChatMessage> = {}): IChatMessage {
  return {
    id: 'msg-1',
    conversationId: 'conv-1',
    sender: alice,
    content: 'Anh moi tu Ha Noi ve',
    createdAt: '2026-12-28T10:50:00Z',
    ...overrides,
  };
}

describe('chatQuoteHelpers', () => {
  it('computes swipe-to-quote offset linearly up to 52px and rubber-bands cleanly to 76px', () => {
    assert.equal(computeSwipeQuoteOffset(-12), 0);
    assert.equal(computeSwipeQuoteOffset(0), 0);
    assert.equal(computeSwipeQuoteOffset(24), 24);
    assert.equal(
      computeSwipeQuoteOffset(SWIPE_QUOTE_THRESHOLD_PX),
      SWIPE_QUOTE_THRESHOLD_PX,
    );

    const pastThreshold = computeSwipeQuoteOffset(80);
    assert.ok(pastThreshold > SWIPE_QUOTE_THRESHOLD_PX);
    assert.ok(pastThreshold < 80);

    assert.equal(computeSwipeQuoteOffset(300), SWIPE_QUOTE_MAX_OFFSET_PX);
    assert.equal(shouldAllowSwipeToQuote(SWIPE_LEFT_EDGE_GUARD_PX - 1), false);
    assert.equal(shouldAllowSwipeToQuote(SWIPE_LEFT_EDGE_GUARD_PX), true);
  });

  it('builds a reply preview with hydrated group nickname and attachment metadata', () => {
    const mediaMsg = makeMessage({
      id: 'msg-video-1',
      content: '',
      attachments: [
        {
          id: 'att-1',
          fileName: 'demo-clip.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 4_200_000,
          kind: 'video',
          downloadUrl: '/api/chat/attachments/att-1',
        },
        {
          id: 'att-2',
          fileName: 'second-clip.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 2_100_000,
          kind: 'video',
          downloadUrl: '/api/chat/attachments/att-2',
        },
      ],
    });

    const preview = buildChatReplyPreview(mediaMsg, groupConv);
    assert.equal(preview.id, 'msg-video-1');
    assert.equal(preview.sender.nickname, 'Alice Dev');
    assert.equal(preview.attachmentCount, 2);
    assert.deepEqual(preview.firstAttachment, {
      id: 'att-1',
      fileName: 'demo-clip.mp4',
      mimeType: 'video/mp4',
      kind: 'video',
      downloadUrl: '/api/chat/attachments/att-1',
    });
    assert.equal(
      resolveReplySenderDisplayName(preview, groupConv, 'Member'),
      'Alice Dev',
    );
  });

  it('summarizes text, sticker, photo, video, file, shared post, and empty replies', () => {
    const textPreview = buildChatReplyPreview(makeMessage());
    assert.deepEqual(getReplyPreviewSummary(textPreview, mockT, 'en'), {
      kind: 'text',
      text: 'Anh moi tu Ha Noi ve',
    });

    const stickerPreview: IChatReplyPreview = {
      id: 'msg-s',
      sender: alice,
      content: '',
      createdAt: '2026-12-28T10:50:00Z',
      sticker: {
        id: 'coffee',
        packId: 'capybara',
        url: 'https://s3.codeandcafe.com/cnc-blog/stickers/capybara/coffee.webp',
        label: { vi: 'Ca phe code', en: 'Coffee & Code', ja: 'コーヒータイム' },
        width: 512,
        height: 512,
      },
    };
    assert.deepEqual(getReplyPreviewSummary(stickerPreview, mockT, 'en'), {
      kind: 'sticker',
      text: 'Sticker: Coffee & Code',
    });
    assert.deepEqual(getReplyPreviewSummary(stickerPreview, mockT, 'ja'), {
      kind: 'sticker',
      text: 'Sticker: コーヒータイム',
    });

    const multiPhotoPreview: IChatReplyPreview = {
      id: 'msg-p',
      sender: alice,
      content: '',
      createdAt: '2026-12-28T10:50:00Z',
      attachmentCount: 3,
      firstAttachment: {
        id: 'att-p1',
        fileName: 'pic.jpg',
        mimeType: 'image/jpeg',
        kind: 'image',
        downloadUrl: '/api/chat/attachments/att-p1',
      },
    };
    assert.deepEqual(getReplyPreviewSummary(multiPhotoPreview, mockT, 'en'), {
      kind: 'image',
      text: '3 photos',
    });

    const singleVideoPreview: IChatReplyPreview = {
      id: 'msg-v',
      sender: alice,
      content: '',
      createdAt: '2026-12-28T10:50:00Z',
      attachmentCount: 1,
      firstAttachment: {
        id: 'att-v1',
        fileName: 'walk.webm',
        mimeType: 'video/webm',
        kind: 'video',
        downloadUrl: '/api/chat/attachments/att-v1',
      },
    };
    assert.deepEqual(getReplyPreviewSummary(singleVideoPreview, mockT, 'en'), {
      kind: 'video',
      text: 'Video',
    });

    const filePreview: IChatReplyPreview = {
      id: 'msg-f',
      sender: alice,
      content: '',
      createdAt: '2026-12-28T10:50:00Z',
      attachmentCount: 2,
      firstAttachment: {
        id: 'att-f1',
        fileName: 'spec.pdf',
        mimeType: 'application/pdf',
        kind: 'file',
        downloadUrl: '/api/chat/attachments/att-f1',
      },
    };
    assert.deepEqual(getReplyPreviewSummary(filePreview, mockT, 'en'), {
      kind: 'file',
      text: 'spec.pdf (+1)',
    });

    const postPreview: IChatReplyPreview = {
      id: 'msg-post',
      sender: alice,
      content: '',
      createdAt: '2026-12-28T10:50:00Z',
      sharedPostTitle: 'Building TanStack Start SSR',
    };
    assert.deepEqual(getReplyPreviewSummary(postPreview, mockT, 'en'), {
      kind: 'post',
      text: 'Building TanStack Start SSR',
    });

    const emptyPreview: IChatReplyPreview = {
      id: 'msg-empty',
      sender: alice,
      content: '   ',
      createdAt: '2026-12-28T10:50:00Z',
    };
    assert.deepEqual(getReplyPreviewSummary(emptyPreview, mockT, 'en'), {
      kind: 'fallback',
      text: 'Message',
    });
  });

  it('safely escapes attribute selector values', () => {
    assert.equal(escapeAttributeSelectorValue('abc-123'), 'abc-123');
    assert.equal(escapeAttributeSelectorValue('a"b\\c'), 'a\\"b\\\\c');
  });

  it('classifies previewable photo and video files by MIME and extension fallback', () => {
    assert.equal(
      isPreviewableChatImageFile({ name: 'pic.jpg', type: 'image/jpeg' }),
      true,
    );
    assert.equal(
      isPreviewableChatImageFile({ name: 'shot.webp', type: '' }),
      true,
    );
    assert.equal(
      isPreviewableChatImageFile({ name: 'vector.svg', type: 'image/svg+xml' }),
      false,
    );
    assert.equal(
      isPreviewableChatVideoFile({ name: 'clip.mp4', type: 'video/mp4' }),
      true,
    );
    assert.equal(
      isPreviewableChatVideoFile({ name: 'screen.webm', type: 'video/webm' }),
      true,
    );
    assert.equal(
      isPreviewableChatVideoFile({ name: 'iphone.mov', type: '' }),
      true,
    );
    assert.equal(
      isPreviewableChatVideoFile({
        name: 'cam.3gp',
        type: 'application/octet-stream',
      }),
      true,
    );
    assert.equal(
      isPreviewableChatVideoFile({ name: 'movie.mkv', type: '' }),
      true,
    );
    assert.equal(
      isPreviewableChatVideoFile({ name: 'report.pdf', type: 'application/pdf' }),
      false,
    );
  });
});
