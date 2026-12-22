import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route } from "react-router-dom";
import SiteLayout from "@/components/site/SiteLayout";
import Home from "./pages/Home";
import About from "./pages/About";
import NflAgent from "./pages/NflAgent";
import Legal from "./pages/Legal";
import Entrepreneur from "./pages/Entrepreneur";
import Speaking from "./pages/Speaking";
import Insights from "./pages/Insights";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import Guide from "./pages/Guide";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

/**
 * Everything inside the router. The router itself comes from the caller, so the
 * browser (main.tsx) and the build-time render (entry-server.tsx) share this one
 * route tree.
 */
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/nfl-agent" element={<NflAgent />} />
          <Route path="/legal" element={<Legal />} />
          {/* Guides, from content/guides/. An unknown slug renders NotFound. */}
          <Route path="/legal/:slug" element={<Guide />} />
          <Route path="/nfl-agent/:slug" element={<Guide />} />
          <Route path="/entrepreneur" element={<Entrepreneur />} />
          <Route path="/speaking" element={<Speaking />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/contact" element={<Contact />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
