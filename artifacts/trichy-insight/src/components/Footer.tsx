import { Facebook, Globe, Instagram, Mail, MapPin, Phone, Youtube } from "lucide-react";
import { Link } from "react-router-dom";
import logo from "@/assets/logo.png";

const Footer = () => {
  return (
    <footer className="bg-secondary text-secondary-foreground border-t border-muted-foreground/10">
      {/* Main footer grid */}
      <div className="container py-10 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">

          {/* Brand column */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 mb-4 group w-fit">
              <img src={logo} alt="Trichy Insight" className="h-11 w-auto" />
              <div>
                <div className="font-heading text-lg uppercase font-bold leading-none">
                  Trichy <span className="text-primary">Insight</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">தமிழ்நாட்டின் குரல்</div>
              </div>
            </Link>
            <p className="text-muted-foreground text-sm leading-relaxed mb-5">
              சொல்லப்படாததை சொல்லுவோம்.<br />
              கேட்கப்படாததை கேட்போம்.<br />
              <span className="text-primary font-medium">இது Trichy Insight.</span>
            </p>
            <div className="flex gap-2.5">
              {[
                { href: "https://www.youtube.com/@trichyinsight", icon: Youtube, label: "YouTube" },
                { href: "https://www.instagram.com/trichyinsight/", icon: Instagram, label: "Instagram" },
                { href: "https://www.facebook.com/trichyinsight", icon: Facebook, label: "Facebook" },
                { href: "https://www.trichyinsight.online/", icon: Globe, label: "Website" },
              ].map(({ href, icon: Icon, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-9 h-9 border border-muted-foreground/25 flex items-center justify-center hover:border-primary hover:text-primary hover:bg-primary/10 transition-all"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-heading uppercase text-xs tracking-widest mb-4 text-primary border-b border-primary/30 pb-2">
              விரைவு இணைப்புகள்
            </h3>
            <ul className="space-y-2.5">
              {[
                { label: "சமீபத்திய செய்திகள்", href: "#latest" },
                { label: "குடிமை பிரச்சனைகள்", href: "#civic" },
                { label: "அரசியல் பகுப்பாய்வு", href: "#political" },
                { label: "வைரல் உள்ளடக்கம்", href: "#viral" },
                { label: "விளம்பரம் செய்ய", href: "#advertise" },
              ].map(({ label, href }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5 group"
                  >
                    <span className="w-0 group-hover:w-2 h-0.5 bg-primary transition-all shrink-0" />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-heading uppercase text-xs tracking-widest mb-4 text-primary border-b border-primary/30 pb-2">
              தொடர்பு
            </h3>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://maps.google.com/?q=Tiruchirappalli,Tamil+Nadu"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2.5 text-sm text-muted-foreground hover:text-primary transition-colors group"
                >
                  <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>திருச்சிராப்பள்ளி,<br />தமிழ்நாடு</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:contact@trichyinsight.com"
                  className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  <Mail className="h-4 w-4 text-primary shrink-0" />
                  contact@trichyinsight.com
                </a>
              </li>
              <li>
                <a
                  href="tel:+919600210429"
                  className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  <Phone className="h-4 w-4 text-primary shrink-0" />
                  +91 96002 10429
                </a>
              </li>
            </ul>
          </div>

          {/* Ad / promo */}
          <div className="sm:col-span-2 lg:col-span-1">
            <h3 className="font-heading uppercase text-xs tracking-widest mb-4 text-primary border-b border-primary/30 pb-2">
              விளம்பரம் செய்யுங்கள்
            </h3>
            <div className="border border-dashed border-muted-foreground/30 p-4 text-center">
              <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
                ஆயிரக்கணக்கான உள்ளூர் பார்வையாளர்களை <span className="text-foreground font-medium">₹3,000</span> முதல் எட்டுங்கள்.
              </p>
              <a
                href="#advertise"
                className="inline-block bg-primary text-primary-foreground text-xs font-heading uppercase tracking-wider px-4 py-2 hover:bg-primary/90 transition-colors"
              >
                விலைகள் பார்க்க
              </a>
            </div>

            <div className="mt-4 p-3 bg-muted/20 border border-muted-foreground/10 text-xs text-muted-foreground leading-relaxed">
              <span className="font-heading text-primary uppercase tracking-wider text-[10px]">WhatsApp News</span><br />
              உடனடி செய்திகளுக்கு WhatsApp-ல் இணைந்திடுங்கள்.{" "}
              <a
                href="https://wa.me/919600210429"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-medium"
              >
                இப்போதே சேருங்கள் →
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-muted-foreground/15">
        <div className="container py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© 2026 Trichy Insight. அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.</span>
          <div className="flex items-center gap-4">
            <span>டிஜிட்டல் விசாரணை ஊடகம் – திருச்சிராப்பள்ளி</span>
            <Link to="/admin" className="hover:text-primary transition-colors">Admin</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
