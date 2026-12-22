import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import { BecomingScene } from './scene/BecomingScene'
import { ChaosScene } from './scene/ChaosScene'
import { DualityScene } from './scene/DualityScene'
import { EmergenceScene } from './scene/EmergenceScene'
import { InfinityScene } from './scene/InfinityScene'
import { OpeningScene } from './scene/OpeningScene'

function App() {
  const reducedMotion = usePrefersReducedMotion()
  useSmoothScroll(reducedMotion)

  return (
    <main>
      <OpeningScene />
      <ChaosScene />
      <InfinityScene />
      <DualityScene />
      <BecomingScene />
      <EmergenceScene />
    </main>
  )
}

export default App
