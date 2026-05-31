import { format } from 'date-fns'

export const CERTIFICATE_PLATFORM_NAME = 'PyLearn'

export type CertificatePdfPayload = {
  platformName: string
  userName: string
  courseName: string
  completionDate: Date
  grade: number | null
  certificateId: string
}

export async function downloadCertificatePdf(
  payload: CertificatePdfPayload
): Promise<void> {
  const { jsPDF } = await import('jspdf')

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 18

  doc.setDrawColor(37, 99, 235)
  doc.setLineWidth(1.2)
  doc.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2)

  doc.setDrawColor(147, 197, 253)
  doc.setLineWidth(0.4)
  doc.rect(margin + 4, margin + 4, pageWidth - (margin + 4) * 2, pageHeight - (margin + 4) * 2)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(37, 99, 235)
  doc.text(payload.platformName, pageWidth / 2, 42, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(100, 116, 139)
  doc.text('AI-Powered Python Learning Platform', pageWidth / 2, 50, {
    align: 'center',
  })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(28)
  doc.setTextColor(15, 23, 42)
  doc.text('Certificate of Completion', pageWidth / 2, 72, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(22, 163, 74)
  doc.text('COURSE COMPLETED', pageWidth / 2, 80, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(13)
  doc.setTextColor(71, 85, 105)
  doc.text('This certifies that', pageWidth / 2, 92, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.setTextColor(15, 23, 42)
  doc.text(payload.userName, pageWidth / 2, 106, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(13)
  doc.setTextColor(71, 85, 105)
  doc.text('has successfully completed', pageWidth / 2, 120, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(37, 99, 235)
  doc.text(payload.courseName, pageWidth / 2, 134, { align: 'center' })

  const dateLabel = format(payload.completionDate, 'MMMM d, yyyy')
  const gradeLabel =
    payload.grade !== null ? `Final grade: ${payload.grade}/100` : 'Final grade: N/A'

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(71, 85, 105)
  doc.text(`Completion date: ${dateLabel}`, pageWidth / 2, 152, { align: 'center' })
  doc.text(gradeLabel, pageWidth / 2, 160, { align: 'center' })

  doc.setFontSize(9)
  doc.setTextColor(148, 163, 184)
  doc.text(
    `Certificate ID: ${payload.certificateId}`,
    pageWidth / 2,
    pageHeight - 28,
    { align: 'center' }
  )

  const safeCourse = payload.courseName
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40)

  doc.save(`certificate-${safeCourse || 'course'}.pdf`)
}
