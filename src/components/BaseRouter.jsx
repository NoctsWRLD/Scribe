import { BrowserRouter } from 'react-router-dom'

export function BaseRouter({ children }) {
  return <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
}
