import { redirect } from 'next/navigation'

export default function AdminEnrollmentsRedirect() {
  redirect('/admin/users')
}
