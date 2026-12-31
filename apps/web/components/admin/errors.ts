import { ApiError } from '@/lib/api-client'

const TEXT: Record<string, string> = {
  offline: 'به سرور وصل نشد. اینترنتت رو ببین و دوباره بزن.',
  wrong_password: 'رمز درست نیست.',
  already_set: 'رمز این پنل قبلاً گذاشته شده.',
  too_many: 'چند بار پشت هم زدی. یه ربع دیگه دوباره امتحان کن.',
  not_configured: 'روی سرور هنوز ADMIN_TOKEN تنظیم نشده.',
  not_found: 'این یادداشت دیگه وجود نداره.',
  bad_token: 'این توکن درست نیست. دوباره از BotFather کپیش کن.',
  unreachable: 'سرور به تلگرام دسترسی نداره.',
  bot_in_use: 'این ربات جای دیگه‌ای وصله. یه ربات جدا بساز.',
  bot_blocked: 'ربات رو توی تلگرام بلاک کردی. بازش کن و دوباره بزن.',
  link_expired: 'لینک اتصال قدیمی شد. دوباره وصل کن.',
  needs_token: 'کلید سرور عوض شده. توکن ربات رو دوباره وارد کن.',
  signed_out: 'از پنل خارج شدی. دوباره وارد شو.',
  not_connected: 'اول تلگرام خودت رو وصل کن.',
}

export function explain(error: unknown) {
  return (error instanceof ApiError && TEXT[error.code]) || 'نشد. چند لحظه بعد دوباره بزن.'
}
