import React from 'react';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  tag?: string;
}

export interface FaqRow {
  id: string;
  speed?: string;
  direction?: 'left' | 'right';
  faqItems: FaqItem[];
}

export interface FaqSectionData {
  mainTitle: string;
  mainSubtitle: string;
  rows: FaqRow[];
}

/**
 * FaqCard
 * Reusable card for a single FAQ item matching site theme.
 */
export const FaqCard: React.FC<{ question: string; answer: string; tag?: string }> = ({
  question,
  answer,
  tag
}) => {
  return (
    <div
      className="flex flex-col items-start gap-3 p-6 rounded-xl border w-[340px] sm:w-[380px] md:w-[420px] flex-shrink-0 cursor-pointer"
      style={{
        background: 'var(--surface-card)',
        borderColor: 'var(--hairline-strong)',
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.25)',
        backdropFilter: 'blur(12px)'
      }}
    >
      {tag && (
        <span
          className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
          style={{
            background: 'rgba(255, 128, 31, 0.12)',
            color: 'var(--accent-orange)',
            border: '1px solid rgba(255, 128, 31, 0.25)'
          }}
        >
          {tag}
        </span>
      )}
      <h3
        className="text-base md:text-lg font-medium leading-snug"
        style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)' }}
      >
        {question}
      </h3>
      <p
        className="text-xs md:text-sm leading-relaxed"
        style={{ color: 'var(--mute)' }}
      >
        {answer}
      </p>
    </div>
  );
};

/**
 * HorizontalScroller
 * Wraps children and creates a seamless horizontal looping animation.
 */
export const HorizontalScroller: React.FC<{
  children: React.ReactNode;
  speed?: string;
  direction?: 'left' | 'right';
}> = ({ children, speed = '40s', direction = 'left' }) => {
  const animationClass =
    direction === 'right' ? 'animate-scroll-horizontal-reverse' : 'animate-scroll-horizontal';

  // Inline style to set the CSS custom property for scroll duration.
  const style = { '--scroll-duration': speed } as React.CSSProperties;

  return (
    <div className="w-full overflow-hidden group relative scroller-mask py-2">
      <div className={`flex ${animationClass}`} style={style}>
        <div className="flex items-stretch justify-center flex-shrink-0 gap-6 px-3">
          {children}
        </div>
        {/* duplicate for seamless loop */}
        <div
          className="flex items-stretch justify-center flex-shrink-0 gap-6 px-3"
          aria-hidden="true"
        >
          {children}
        </div>
      </div>
    </div>
  );
};

/**
 * FaqSection
 * Assembles title, subtitle, and multiple horizontal rows.
 */
export const FaqSection: React.FC<{ data: FaqSectionData }> = ({ data }) => {
  return (
    <div className="relative flex flex-col items-center gap-10 p-4 md:p-10 w-full max-w-7xl mx-auto">
      <div className="flex flex-col items-center gap-4 text-center z-10 max-w-3xl">
        <h2
          className="display-xl"
          style={{
            fontSize: 'clamp(32px, 5vw, 56px)',
            fontFamily: 'var(--font-display)',
            fontWeight: 400,
            lineHeight: 1.1,
            color: 'var(--ink)',
            opacity: 0,
            animation: 'fadeInUp 0.7s ease-out 0.2s forwards'
          }}
        >
          {data.mainTitle}
        </h2>
        <p
          className="subtitle mute"
          style={{
            maxWidth: '560px',
            margin: '0 auto',
            lineHeight: '1.6',
            color: 'var(--mute)',
            opacity: 0,
            animation: 'fadeInUp 0.7s ease-out 0.4s forwards'
          }}
        >
          {data.mainSubtitle}
        </p>
      </div>

      <div className="flex flex-col gap-6 z-10 w-full">
        {data.rows.map((row) => (
          <HorizontalScroller key={row.id} speed={row.speed} direction={row.direction}>
            {row.faqItems.map((item) => (
              <FaqCard key={item.id} question={item.question} answer={item.answer} tag={item.tag} />
            ))}
          </HorizontalScroller>
        ))}
      </div>
    </div>
  );
};

export default FaqSection;
