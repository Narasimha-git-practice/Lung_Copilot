import { createContext, useContext, useEffect, useState } from 'react'

const PageHeaderContext = createContext({
  header: { title: '', backTo: null, actions: null },
  setHeader: () => {},
})

export function PageHeaderProvider({ children }) {
  const [header, setHeader] = useState({ title: '', backTo: null, actions: null })
  return (
    <PageHeaderContext.Provider value={{ header, setHeader }}>
      {children}
    </PageHeaderContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePageHeaderState() {
  return useContext(PageHeaderContext).header
}

/**
 * Call inside pages rendered within a RoleShell to update the single shell header cleanly.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function usePageHeader(title, backTo = null, actions = null) {
  const { setHeader } = useContext(PageHeaderContext)
  useEffect(() => {
    setHeader({ title, backTo, actions })
    return () => setHeader({ title: '', backTo: null, actions: null })
  }, [title, backTo, actions, setHeader])
}
