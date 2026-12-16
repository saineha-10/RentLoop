import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import AuthLayout from './components/AuthLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { Spinner } from './components/Skeleton.jsx'

const Home = lazy(() => import('./pages/Home.jsx'))
const ItemList = lazy(() => import('./pages/ItemList.jsx'))
const ItemDetail = lazy(() => import('./pages/ItemDetail.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Register = lazy(() => import('./pages/Register.jsx'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const BookingDetail = lazy(() => import('./pages/BookingDetail.jsx'))
const Notifications = lazy(() => import('./pages/Notifications.jsx'))
const Nearby = lazy(() => import('./pages/Nearby.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

function PageLoader() {
  return (
    <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-20 text-sm text-muted" role="status">
      <Spinner className="h-6 w-6" />
      <span>Loading…</span>
    </div>
  )
}

function withSuspense(node) {
  return <Suspense fallback={<PageLoader />}>{node}</Suspense>
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: withSuspense(<Home />) },
      { path: '/items', element: withSuspense(<ItemList />) },
      { path: '/items/:id', element: withSuspense(<ItemDetail />) },
      { path: '/nearby', element: withSuspense(<Nearby />) },
      {
        path: '/profile',
        element: <ProtectedRoute>{withSuspense(<Profile />)}</ProtectedRoute>,
      },
      {
        path: '/dashboard',
        element: <ProtectedRoute>{withSuspense(<Dashboard />)}</ProtectedRoute>,
      },
      {
        path: '/bookings/:id',
        element: <ProtectedRoute>{withSuspense(<BookingDetail />)}</ProtectedRoute>,
      },
      {
        path: '/notifications',
        element: <ProtectedRoute>{withSuspense(<Notifications />)}</ProtectedRoute>,
      },
      { path: '*', element: withSuspense(<NotFound />) },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: withSuspense(<Login />) },
      { path: '/register', element: withSuspense(<Register />) },
      { path: '/forgot-password', element: withSuspense(<ForgotPassword />) },
      { path: '/reset-password', element: withSuspense(<ResetPassword />) },
    ],
  },
])

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
