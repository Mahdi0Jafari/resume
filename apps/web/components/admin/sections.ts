import type { IconName } from '@/components/admin/Icon'

type Section = {
  href: string
  label: string
  icon: IconName
  /** Which number from /admin/overview to show next to it. */
  badge?: 'waiting'
}

/**
 * The panel's menu. To add a section: one line here, a page in app/admin/, and
 * a module in the API's app/api/admin/. Sign-in, layout and phone navigation
 * come with it.
 */
export const SECTIONS: Section[] = [
  { href: '/admin', label: 'نمای کلی', icon: 'overview' },
  { href: '/admin/notes', label: 'یادداشت‌ها', icon: 'notes', badge: 'waiting' },
  { href: '/admin/landing', label: 'صفحه‌ی اول', icon: 'home' },
  { href: '/admin/studio', label: 'استودیو', icon: 'studio' },
  { href: '/admin/settings', label: 'تنظیمات', icon: 'settings' },
]
