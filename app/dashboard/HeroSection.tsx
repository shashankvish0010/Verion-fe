import { Button } from "@/components/ui/button";
import { ArrowRight, FileText } from "lucide-react";
import k3Logo from "@/assets/k3-logo.png";
import { useRouter } from "next/navigation";

const HeroSection = () => {
  const router = useRouter();

  return (
    <div className="relative min-h-screen flex items-center overflow-hidden">
      {/* Background with subtle gradient */}
      <div className="absolute inset-0 z-0 bg-gradient-hero"></div>

      {/* Content */}
      <div className="relative z-10 w-full px-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          {/* Logo Section - Left Side */}
          <div className="flex-shrink-0">
            <img 
              src="https://cyxwxaarn5kupmub.public.blob.vercel-storage.com/images-12.jpeg"
              alt="K3 Logo"
              className="w-96 h-96 object-contain"
            />
          </div>

          {/* Content Section - Right Side */}
          <div className="flex-1 max-w-2xl space-y-8">
            <div className="space-y-6">
              <h1 className="text-5xl md:text-6xl font-bold text-foreground leading-tight">
                Process. <span className="bg-gradient-primary bg-clip-text text-transparent">Analyze</span>. Execute.
              </h1>
              <p className="text-xl md:text-2xl text-muted-foreground leading-relaxed">
                The most powerful AI platform for legal professionals. Process 400,000+ documents, 
                generate legal content, and discover insights with unprecedented speed and accuracy.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4">
              <Button variant="hero" size="lg" className="text-lg px-8 py-4">
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Button>
              <Button 
                variant="glass" 
                size="lg" 
                className="text-lg px-8 py-4"
                onClick={() => router.push('/draft-document')}
              >
                <FileText className="w-5 h-5 mr-2" />
                Draft Legal Documents
              </Button>
              <Button variant="glass" size="lg" className="text-lg px-8 py-4">
                Watch Demo
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroSection