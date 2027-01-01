import { normalizeSeoLocale, type SeoLocale } from '@/lib/seo/site';

const STRINGS = {
  vi: {
    region: 'Thông báo của trang',
    close: 'Đóng thông báo',
    releaseTitle: 'Ứng dụng Android có bản mới',
    releaseVersion: 'Phiên bản {version}',
    download: 'Tải về',
    viewRelease: 'Xem bản mới',
    whatsNew: 'Có gì mới',
    permissionTitle: 'Nhận thông báo tin nhắn và cuộc gọi',
    permissionBody:
      'Trình duyệt sẽ báo khi bạn đang ở tab hoặc cửa sổ khác. Bạn có thể tắt bất cứ lúc nào.',
    enable: 'Bật thông báo',
    later: 'Để sau',
    settingTitle: 'Thông báo trên trình duyệt',
    settingBody: 'Báo tin nhắn và cuộc gọi khi bạn đang ở tab khác.',
    settingBlocked:
      'Trình duyệt đang chặn. Bấm biểu tượng cạnh địa chỉ trang rồi cho phép Thông báo.',
    settingEnable: 'Bật',
    enabledTitle: 'Đã bật thông báo',
    enabledBody: 'Tin nhắn và cuộc gọi mới sẽ hiện ở đây.',
    attachment: 'Đã gửi tệp đính kèm',
  },
  en: {
    region: 'Site notices',
    close: 'Close notice',
    releaseTitle: 'New Android app version',
    releaseVersion: 'Version {version}',
    download: 'Download',
    viewRelease: 'See the new version',
    whatsNew: "What's new",
    permissionTitle: 'Get notified about messages and calls',
    permissionBody:
      'Your browser will alert you while you are in another tab or window. You can turn this off at any time.',
    enable: 'Turn on',
    later: 'Not now',
    settingTitle: 'Browser notifications',
    settingBody: 'Alerts for messages and calls while you are in another tab.',
    settingBlocked:
      'Blocked by your browser. Use the icon next to the page address to allow notifications.',
    settingEnable: 'Turn on',
    enabledTitle: 'Notifications are on',
    enabledBody: 'New messages and calls will show up here.',
    attachment: 'Sent an attachment',
  },
  ja: {
    region: 'サイトからのお知らせ',
    close: 'お知らせを閉じる',
    releaseTitle: 'Android アプリの新バージョン',
    releaseVersion: 'バージョン {version}',
    download: 'ダウンロード',
    viewRelease: '新バージョンを見る',
    whatsNew: '変更点',
    permissionTitle: 'メッセージと通話の通知を受け取る',
    permissionBody:
      '別のタブやウィンドウを使用中でもブラウザーがお知らせします。いつでもオフにできます。',
    enable: '通知をオンにする',
    later: 'あとで',
    settingTitle: 'ブラウザー通知',
    settingBody: '別のタブを使用中にメッセージと通話をお知らせします。',
    settingBlocked:
      'ブラウザーでブロックされています。アドレス横のアイコンから通知を許可してください。',
    settingEnable: 'オンにする',
    enabledTitle: '通知をオンにしました',
    enabledBody: '新しいメッセージと通話がここに表示されます。',
    attachment: '添付ファイルを送信しました',
  },
} satisfies Record<SeoLocale, Record<string, string>>;

export type SiteNoticeStrings = (typeof STRINGS)['vi'];

export function getSiteNoticeStrings(lang?: string | null): SiteNoticeStrings {
  return STRINGS[normalizeSeoLocale(lang)];
}
