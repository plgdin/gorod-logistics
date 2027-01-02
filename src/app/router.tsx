import React, { Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { RequireAuth } from '../components/auth/RequireAuth';
import { HomePage } from '../pages/HomePage';

const AirCargoPage = React.lazy(() =>
  import('../pages/AirCargoPage').then((m) => ({ default: m.AirCargoPage }))
);
const SeaCargoPage = React.lazy(() =>
  import('../pages/SeaCargoPage').then((m) => ({ default: m.SeaCargoPage }))
);
const ServicesPage = React.lazy(() =>
  import('../pages/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const FacilitiesPage = React.lazy(() =>
  import('../pages/FacilitiesPage').then((m) => ({ default: m.FacilitiesPage }))
);
const AboutPage = React.lazy(() =>
  import('../pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = React.lazy(() =>
  import('../pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPage = React.lazy(() =>
  import('../pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = React.lazy(() =>
  import('../pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const NotFoundPage = React.lazy(() =>
  import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const LoginPage = React.lazy(() =>
  import('../pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminDashboard = React.lazy(() =>
  import('../pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const SOPPage = React.lazy(() =>
  import('../pages/SOPPage').then((m) => ({ default: m.SOPPage }))
);

const withSuspense = (node: React.ReactNode) => (
  <Suspense fallback={<div className="min-h-screen bg-[#191919]" />}>{node}</Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/login',
    element: withSuspense(<LoginPage />),
  },
  {
    path: '/admin',
    element: <RequireAuth>{withSuspense(<AdminDashboard />)}</RequireAuth>,
  },
  {
    path: '/sop',
    element: <RequireAuth>{withSuspense(<SOPPage />)}</RequireAuth>,
  },
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <HomePage bgVariant="night" />,
      },
      {
        path: 'day',
        element: <HomePage bgVariant="day" />,
      },
      {
        path: 'tariffs/air-cargo',
        element: withSuspense(<AirCargoPage />),
      },
      {
        path: 'tariffs/sea-cargo',
        element: withSuspense(<SeaCargoPage />),
      },
      {
        path: 'services',
        element: withSuspense(<ServicesPage />),
      },
      {
        path: 'facilities',
        element: withSuspense(<FacilitiesPage />),
      },
      {
        path: 'about',
        element: withSuspense(<AboutPage />),
      },
      {
        path: 'contact',
        element: withSuspense(<ContactPage />),
      },
      {
        path: 'privacy',
        element: withSuspense(<PrivacyPage />),
      },
      {
        path: 'terms',
        element: withSuspense(<TermsPage />),
      },
      {
        path: '*',
        element: withSuspense(<NotFoundPage />),
      },
    ],
  },
]);
