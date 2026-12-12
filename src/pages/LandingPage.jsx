import { Navbar } from '@/components/layout/Navbar'
import { Hero } from '@/components/landing/Hero'
import { InterviewPrep } from '@/components/landing/InterviewPrep'
import { HowItWorks } from '@/components/landing/HowItWorks'
import { ClosingCTA } from '@/components/landing/ClosingCTA'
import { Footer } from '@/components/layout/Footer'

export function LandingPage() {
  return (
    <div className="careerlaunch-app">
      <Navbar />

      <main>
        <Hero />
        <InterviewPrep />
        <HowItWorks />
        <ClosingCTA />
      </main>

      <Footer />
    </div>
  )
}

export default LandingPage
