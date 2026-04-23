import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import BrowsePage from './pages/BrowsePage'
import SpecPage from './pages/SpecPage'
import PrPage from './pages/PrPage'
import PrSpecPage from './pages/PrSpecPage'
import SearchPage from './pages/SearchPage'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/browse" element={<BrowsePage />} />
        <Route path="/spec/:id" element={<SpecPage />} />
        <Route path="/pr" element={<PrPage />} />
        <Route path="/pr/:repo/:number" element={<PrPage />} />
        <Route path="/pr/:repo/:number/spec/:idx" element={<PrSpecPage />} />
        <Route path="/search" element={<SearchPage />} />
      </Routes>
    </Layout>
  )
}
