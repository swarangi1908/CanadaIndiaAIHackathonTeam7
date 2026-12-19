import {
  BadgeCheck,
  ClipboardList,
  FlaskConical,
  HeartHandshake,
  LayoutDashboard,
  Route,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { PatientBanner } from '@/components/layout/PatientBanner'
import { TopBar } from '@/components/layout/TopBar'
import { Toaster } from '@/components/ui/sonner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TooltipProvider } from '@/components/ui/tooltip'
import { NavigationProvider, useNavigation } from '@/lib/navigation'
import { BoardTab } from '@/tabs/BoardTab'
import { DecisionLabTab } from '@/tabs/DecisionLabTab'
import { HandoffTab } from '@/tabs/HandoffTab'
import { ModelCardTab } from '@/tabs/ModelCardTab'
import { PathwayTab } from '@/tabs/PathwayTab'
import { PatientViewTab } from '@/tabs/PatientViewTab'
import { QueueTab } from '@/tabs/QueueTab'
import type { TabId } from '@/types'

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'board', label: 'Board', icon: LayoutDashboard },
  { id: 'decision-lab', label: 'Decision Lab', icon: FlaskConical },
  { id: 'pathway', label: 'CCS Pathway', icon: Route },
  { id: 'handoff', label: 'Handoff', icon: ClipboardList },
  { id: 'patient', label: 'Patient view', icon: HeartHandshake },
  { id: 'queue', label: 'ED Queue', icon: Users },
  { id: 'model-card', label: 'Model card', icon: BadgeCheck },
]

export default function App() {
  return (
    <NavigationProvider>
      <TooltipProvider>
        <AppShell />
        <Toaster position="bottom-right" closeButton richColors />
      </TooltipProvider>
    </NavigationProvider>
  )
}

function AppShell() {
  const { tab, navigate } = useNavigation()

  return (
    <Tabs value={tab} onValueChange={(v) => navigate(v as TabId)} className="h-dvh gap-0">
      <header className="z-20 shrink-0 border-b bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)]">
        <TopBar />
        <PatientBanner />
        <div className="overflow-x-auto px-3">
          <TabsList className="h-auto gap-1 rounded-none bg-transparent p-0" aria-label="MI Watch sections">
            {TABS.map(({ id, label, icon: Icon }) => (
              <TabsTrigger
                key={id}
                value={id}
                className="relative h-10 flex-none rounded-none border-0 px-3 text-[13px] font-medium text-slate-500 shadow-none hover:text-slate-900 data-[state=active]:bg-transparent data-[state=active]:text-slate-900 data-[state=active]:shadow-none data-[state=active]:after:absolute data-[state=active]:after:inset-x-2 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:rounded-full data-[state=active]:after:bg-slate-900"
              >
                <Icon aria-hidden />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <TabsContent value="board" className="lg:h-full">
          <BoardTab />
        </TabsContent>
        <TabsContent value="decision-lab">
          <DecisionLabTab />
        </TabsContent>
        <TabsContent value="pathway" className="lg:h-full">
          <PathwayTab />
        </TabsContent>
        <TabsContent value="handoff">
          <HandoffTab />
        </TabsContent>
        <TabsContent value="patient">
          <PatientViewTab />
        </TabsContent>
        <TabsContent value="queue">
          <QueueTab />
        </TabsContent>
        <TabsContent value="model-card">
          <ModelCardTab />
        </TabsContent>
      </main>

      <Footer />
    </Tabs>
  )
}
