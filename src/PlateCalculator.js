import { formatWeightFromKg } from './workoutUnits';
import SheetHeader, { SheetOverlay } from './SheetHeader';
import AdaptiveDialogPanel from './AdaptiveDialogPanel';
import {
  calculatePlateBreakdown, plateLoadKg,
  plateSetForLoad,
  DEFAULT_BARBELL_WEIGHT_KG,
} from './plateMath';

const PLATE_COLORS = {
  25: '#e74c3c',
  20: '#3498db',
  15: '#f1c40f',
  10: '#2ecc71',
  5: '#ffffff',
  2.5: '#e74c3c',
  1.25: '#95a5a6',
  1: '#95a5a6',
  0.5: '#95a5a6',
  0.25: '#95a5a6',
};

export default function PlateCalculator({
  weightKg, weightUnit = 'kg', adjustmentNote, incrementKg = 0.5, onClose, theme, t,
  onToggleWeightLimit, weightLimitDisabled = false,
}) {
  const barWeightKg = DEFAULT_BARBELL_WEIGHT_KG;
  const load = plateLoadKg(weightKg);
  const breakdown = calculatePlateBreakdown(load, {
    barWeightKg,
    availablePlatesKg: plateSetForLoad(load, incrementKg),
  });

  return (
    <SheetOverlay zIndex={600} onClick={onClose}>
      <AdaptiveDialogPanel
        onClick={(e) => e.stopPropagation()}
        style={{
          background: theme.card,
          border: `2px solid ${theme.primary}`,
          borderRadius: 12,
          padding: 20,
          maxWidth: 380,
          maxHeight: 'calc(100dvh - 32px)',
          overflowY: 'auto',
          boxSizing: 'border-box',
          width: '100%',
          color: theme.text,
        }}
      >
        <SheetHeader title={t.plateCalculatorTitle} closeLabel={t.plateCalculatorClose || t.resetConfirmCancel} onClose={onClose} />

        {adjustmentNote && <p style={{ margin: '0 0 8px', fontSize: 14, color: theme.primary }}>{adjustmentNote}</p>}
        {onToggleWeightLimit && <p style={{ margin: '0 0 12px', fontSize: 13, color: theme.muted }}>
          {weightLimitDisabled ? t.plateCalculatorLimitDisabledHelp : t.plateCalculatorLimitActiveHelp}
        </p>}

        <p style={{ margin: '0 0 4px', fontSize: 14, color: theme.muted }}>
          {t.plateCalculatorTotal}: <strong style={{ color: theme.text }}>{formatWeightFromKg(load, weightUnit)}{weightUnit === 'lb' && ' (' + formatWeightFromKg(load, 'kg') + ')'}</strong>
        </p>

        <p style={{ margin: '10px 0 16px', fontSize: 14, color: theme.muted }}>
          {t.plateCalculatorBar}: <strong style={{ color: theme.text }}>{barWeightKg} kg</strong>
        </p>

        {breakdown.perSidePlates.length === 0 ? (
          <p style={{ fontSize: 14, color: theme.muted }}>
            {breakdown.requestedTotalKg < barWeightKg ? t.plateCalculatorBelowBar : t.plateCalculatorBarOnly}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: theme.muted }}>
              {t.plateCalculatorPerSide}:
            </p>
            {breakdown.perSidePlates.map((p) => (
              <div
                key={p.weightKg}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: `2px solid ${theme.border}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: PLATE_COLORS[p.weightKg] || theme.primary,
                      border: '2px solid rgba(0,0,0,0.25)',
                      display: 'inline-block',
                    }}
                  />
                  <span style={{ fontWeight: 700 }}>{p.weightKg} kg</span>
                </div>
                <span style={{ fontWeight: 800 }}>× {p.count}</span>
              </div>
            ))}
          </div>
        )}

        {!breakdown.isExact && breakdown.requestedTotalKg >= barWeightKg && (
          <p style={{ fontSize: 12.5, color: '#f39c12', marginBottom: 12 }}>
            {t.plateCalculatorNotExact} {formatWeightFromKg(breakdown.achievedTotalKg, weightUnit)}
          </p>
        )}

        <div className="kelani-button-grid">
          {onToggleWeightLimit && <button type="button" onClick={onToggleWeightLimit} style={{
            minWidth: 0, maxWidth: '100%', padding: 12, fontSize: 14, fontWeight: 700,
            borderRadius: 'var(--kelani-button-radius)', cursor: 'pointer',
          }}>
            {weightLimitDisabled ? t.plateCalculatorEnableLimit : t.plateCalculatorDisableLimit}
          </button>}
        </div>
      </AdaptiveDialogPanel>
    </SheetOverlay>
  );
}
