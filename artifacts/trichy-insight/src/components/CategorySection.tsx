import { ArrowUpRight, Building2, Flame, Landmark, Store } from "lucide-react";

const categories = [
  {
    icon: Building2,
    title: "குடிமை பிரச்சனைகள்",
    id: "civic",
    description: "சாலை நிலை, தண்ணீர், உட்கட்டமைப்பு — தரை மட்ட விசாரணை அறிக்கைகள்.",
    count: "24",
    countLabel: "அறிக்கைகள்",
    color: "from-blue-600/20 to-blue-600/5",
    accent: "text-blue-400",
    border: "hover:border-blue-500/50",
  },
  {
    icon: Landmark,
    title: "அரசியல் பகுப்பாய்வு",
    id: "political",
    description: "உண்மைச் சரிபார்ப்பு, அறிக்கை ஆய்வு, தேர்தல் செய்தி.",
    count: "18",
    countLabel: "அறிக்கைகள்",
    color: "from-purple-600/20 to-purple-600/5",
    accent: "text-purple-400",
    border: "hover:border-purple-500/50",
  },
  {
    icon: Flame,
    title: "வைரல்",
    id: "viral",
    description: "டிரெண்டாகும் கதைகள், தெரு எதிர்வினைகள், இளைஞர் துடிப்பு.",
    count: "32",
    countLabel: "வீடியோக்கள்",
    color: "from-primary/20 to-primary/5",
    accent: "text-primary",
    border: "hover:border-primary/50",
  },
  {
    icon: Store,
    title: "வணிக சிறப்புப் பதிவு",
    id: "business",
    description: "உள்ளூர் வணிகக் கதைகள், சந்தை பார்வைகள், பொருளாதார ஆய்வுகள்.",
    count: "12",
    countLabel: "சிறப்புகள்",
    color: "from-emerald-600/20 to-emerald-600/5",
    accent: "text-emerald-400",
    border: "hover:border-emerald-500/50",
  },
];

const CategorySection = () => {
  return (
    <section className="bg-secondary text-secondary-foreground py-10 sm:py-14">
      <div className="container">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-1 h-8 bg-primary shrink-0" />
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl uppercase">எங்கள் செய்தி கவனம்</h2>
            <p className="text-muted-foreground text-sm mt-0.5">திருச்சியின் ஒவ்வொரு துறையிலும் ஆழமான செய்தி</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <a
              key={cat.id}
              href={`#${cat.id}`}
              className={`group relative border border-muted-foreground/15 ${cat.border} bg-gradient-to-br ${cat.color} p-5 transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5`}
            >
              {/* Top row */}
              <div className="flex items-start justify-between mb-4">
                <div className={`p-2.5 bg-secondary/50 rounded ${cat.accent}`}>
                  <cat.icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className={`h-4 w-4 ${cat.accent} opacity-0 group-hover:opacity-100 transition-all -translate-y-1 group-hover:translate-y-0`} />
              </div>

              <h3 className="font-heading text-sm sm:text-base uppercase leading-tight mb-2">{cat.title}</h3>
              <p className="text-muted-foreground text-xs leading-relaxed line-clamp-2">{cat.description}</p>

              {/* Count badge */}
              <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-muted-foreground/10">
                <span className={`font-heading text-lg font-bold leading-none ${cat.accent}`}>{cat.count}</span>
                <span className="text-muted-foreground text-xs">{cat.countLabel}</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategorySection;
