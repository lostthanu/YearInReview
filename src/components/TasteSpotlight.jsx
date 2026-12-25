import React from 'react';
import { ThumbsUp, ThumbsDown, TrendingDown } from 'lucide-react';
import PosterCard from './PosterCard.jsx';

function SpotlightPanel({ icon: Icon, title, subtitle, badgeText, items, accent, showDeltaFooter, onSelectItem }) {
  if (!items || items.length === 0) return null;

  const isViolet = accent === 'violet';
  const containerGlow = isViolet
    ? 'border-cinemaViolet-500/30 bg-[radial-gradient(ellipse_at_top_left,rgba(139,92,246,0.14),transparent_55%)]'
    : 'border-cinemaOrange-500/30 bg-[radial-gradient(ellipse_at_top_right,rgba(249,115,22,0.14),transparent_55%)]';
  const iconStyle = isViolet
    ? 'bg-cinemaViolet-500/20 text-cinemaViolet-300 border-cinemaViolet-400/40'
    : 'bg-cinemaOrange-500/20 text-cinemaOrange-300 border-cinemaOrange-400/40';
  const pillStyle = isViolet
    ? 'bg-cinemaViolet-500/20 text-violet-200 border-cinemaViolet-400/40'
    : 'bg-cinemaOrange-500/20 text-orange-200 border-cinemaOrange-400/40';

  return (
    <section className={`glass-card rounded-3xl p-5 sm:p-7 border space-y-5 ${containerGlow}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`p-2.5 rounded-2xl border shrink-0 ${iconStyle}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white leading-tight">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${pillStyle}`}>
          {badgeText}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
        {items.slice(0, 10).map((item, idx) => (
          <PosterCard
            key={item.id}
            item={item}
            rank={idx + 1}
            accent={accent}
            showDeltaFooter={showDeltaFooter}
            onClick={onSelectItem}
          />
        ))}
      </div>
    </section>
  );
}

export default function TasteSpotlight({ year, highlights, onSelectItem }) {
  return (
    <div className="space-y-8">
      <SpotlightPanel
        icon={ThumbsUp}
        title="Your Hidden Gems"
        subtitle={`Top 10 titles you rated highest above the IMDb community in ${year}`}
        badgeText="Top 10 Gems"
        items={highlights.hiddenGems}
        accent="violet"
        showDeltaFooter
        onSelectItem={onSelectItem}
      />

      <SpotlightPanel
        icon={ThumbsDown}
        title="Boldest Hot Takes"
        subtitle={`Top 10 titles where you disagreed most strongly below the IMDb average`}
        badgeText="Top 10 Takes"
        items={highlights.hotTakes}
        accent="orange"
        showDeltaFooter
        onSelectItem={onSelectItem}
      />

      <SpotlightPanel
        icon={TrendingDown}
        title={`Lowest Rated of ${year}`}
        subtitle="The bottom 10 movies and episodes from your year on screen"
        badgeText="Lowest 10"
        items={highlights.lowestRated}
        accent="orange"
        showDeltaFooter
        onSelectItem={onSelectItem}
      />
    </div>
  );
}
