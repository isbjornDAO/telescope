import { Metadata } from 'next'

export async function generateMetadata({ params }: { params: { address: string } }): Promise<Metadata> {
  return {
    title: /^0x[0-9a-f]{40}$/i.test(params.address) ? `${params.address.slice(0, 6)}…${params.address.slice(-4)}` : decodeURIComponent(params.address),
    description: `What they say and make on Telescope.`,
    openGraph: {
      images: [`/profile/${params.address}/opengraph-image`],
    },
  }
}

export default function Layout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
} 