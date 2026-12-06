import './globals.css'

export const metadata = {
  title: 'StandBy',
  description: 'A quiet, full-screen bedside clock inspired by iOS StandBy.',
  applicationName: 'StandBy',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
