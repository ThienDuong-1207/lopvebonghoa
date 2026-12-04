import Link from 'next/link'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'

const REASON_MSG: Record<string, string> = {
  oauth:        'Google từ chối đăng nhập. Nếu bạn đang mở link trong Zalo/Facebook, hãy mở lại bằng Chrome hoặc Safari.',
  no_code:      'Không nhận được mã xác thực từ Google. Vui lòng thử lại.',
  session:      'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy bấm "Thử lại" và hoàn tất đăng nhập trên cùng một trình duyệt.',
  no_user:      'Không lấy được thông tin tài khoản Google.',
  no_profile:   'Email này chưa được thêm vào hệ thống. Vui lòng liên hệ Admin.',
  inactive:     'Tài khoản đã bị khóa. Vui lòng liên hệ Admin.',
  unknown_role: 'Vai trò tài khoản không hợp lệ. Vui lòng liên hệ Admin.',
}

interface Props { searchParams: { reason?: string; detail?: string } }

export default function UnauthorizedPage({ searchParams }: Props) {
  const msg =
    REASON_MSG[searchParams.reason ?? ''] ??
    'Email này chưa được cấp quyền vào hệ thống. Vui lòng liên hệ Admin.'

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-gray-200 bg-white p-8 text-center">
        <Lock className="mx-auto mb-4 h-10 w-10 text-[#0D2545]" aria-hidden="true" />
        <h1 className="text-xl font-bold text-[#0D2545]">Không thể đăng nhập</h1>
        <p className="mt-3 text-sm text-gray-600">{msg}</p>
        {searchParams.reason && (
          <p className="mt-3 break-words text-xs text-gray-500">
            Mã lỗi: {searchParams.reason}
            {searchParams.detail ? ` (${searchParams.detail})` : ''}
          </p>
        )}
        <Link href="/auth/login" className="mt-6 block">
          <Button variant="outline" className="w-full">Thử lại</Button>
        </Link>
        <Link href="/" className="mt-3 block">
          <Button variant="ghost" className="w-full text-sm text-gray-500">Về trang chủ</Button>
        </Link>
      </div>
    </div>
  )
}
