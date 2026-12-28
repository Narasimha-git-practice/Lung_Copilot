import DoctorSidebar from '../components/common/DoctorSidebar'
import Navbar from '../components/common/Navbar'

export default function DoctorLayout({ children, title, backTo, actions }) {
  return (
    <div className="flex h-screen bg-[#FAFAF5] text-[#29382E] overflow-hidden">
      <DoctorSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        {title && <Navbar title={title} backTo={backTo} actions={actions} />}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  )
}

