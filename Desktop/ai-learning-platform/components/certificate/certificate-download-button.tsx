'use client'

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  CERTIFICATE_PLATFORM_NAME,
  downloadCertificatePdf,
} from '@/lib/certificate-pdf'
import { ds } from '@/lib/design-system'
import { notify } from '@/lib/notify'

export function CertificateDownloadButton({
  userName,
  courseName,
  completionDateIso,
  grade,
  certificateId,
}: {
  userName: string
  courseName: string
  completionDateIso: string
  grade: number | null
  certificateId: string
}) {
  const [isDownloading, setIsDownloading] = useState(false)

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await downloadCertificatePdf({
        platformName: CERTIFICATE_PLATFORM_NAME,
        userName,
        courseName,
        completionDate: new Date(completionDateIso),
        grade,
        certificateId,
      })
    } catch {
      notify.error('Download failed', 'Could not generate the certificate PDF.')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Button
      type="button"
      className={ds.buttonPrimary}
      onClick={handleDownload}
      disabled={isDownloading}
    >
      {isDownloading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      Download PDF
    </Button>
  )
}
