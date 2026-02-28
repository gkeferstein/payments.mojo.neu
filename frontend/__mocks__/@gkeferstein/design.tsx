import React from 'react';

// Mock components for @gkeferstein/design
export const Card = ({ children, className, onClick }: { 
  children: React.ReactNode; 
  className?: string; 
  onClick?: () => void 
}) => (
  <div className={className} onClick={onClick} data-testid="card">{children}</div>
);

export const CardContent = ({ children, className }: { 
  children: React.ReactNode; 
  className?: string 
}) => (
  <div className={className}>{children}</div>
);

export const CardHeader = ({ children }: { children: React.ReactNode }) => (
  <div>{children}</div>
);

export const CardTitle = ({ children }: { children: React.ReactNode }) => (
  <h3>{children}</h3>
);

export const CardDescription = ({ children }: { children: React.ReactNode }) => (
  <p>{children}</p>
);

export const Button = ({ 
  children, 
  onClick, 
  disabled, 
  variant, 
  type,
  size,
  className 
}: { 
  children: React.ReactNode; 
  onClick?: (e?: React.MouseEvent) => void; 
  disabled?: boolean; 
  variant?: string;
  type?: 'button' | 'submit';
  size?: string;
  className?: string;
}) => (
  <button 
    onClick={onClick} 
    disabled={disabled} 
    type={type || 'button'} 
    className={className}
    data-variant={variant}
    data-size={size}
  >
    {children}
  </button>
);

export const Input = ({ 
  id, 
  type, 
  placeholder, 
  value, 
  onChange, 
  onBlur, 
  disabled, 
  className 
}: {
  id?: string;
  type?: string;
  placeholder?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: () => void;
  disabled?: boolean;
  className?: string;
}) => (
  <input 
    id={id}
    type={type || 'text'}
    placeholder={placeholder}
    value={value}
    onChange={onChange}
    onBlur={onBlur}
    disabled={disabled}
    className={className}
  />
);

export const Label = ({ 
  children, 
  htmlFor, 
  className 
}: { 
  children: React.ReactNode; 
  htmlFor?: string; 
  className?: string 
}) => (
  <label htmlFor={htmlFor} className={className}>{children}</label>
);

export const Badge = ({ 
  children, 
  variant, 
  className 
}: { 
  children: React.ReactNode; 
  variant?: string; 
  className?: string 
}) => (
  <span className={className} data-variant={variant}>{children}</span>
);

export const FeatureTour = () => null;

export const Dialog = ({ 
  children, 
  open, 
  onOpenChange 
}: { 
  children: React.ReactNode; 
  open: boolean; 
  onOpenChange?: (open: boolean) => void;
}) => {
  if (!open) return null;
  return <div data-testid="dialog" role="dialog">{children}</div>;
};

export const DialogContent = ({ 
  children, 
  className 
}: { 
  children: React.ReactNode; 
  className?: string;
}) => (
  <div className={className} data-testid="dialog-content">{children}</div>
);

export const DialogHeader = ({ children }: { children: React.ReactNode }) => (
  <div data-testid="dialog-header">{children}</div>
);

export const DialogTitle = ({ children, className }: { 
  children: React.ReactNode; 
  className?: string;
}) => (
  <h2 className={className} data-testid="dialog-title">{children}</h2>
);

export const DialogDescription = ({ children, className }: { 
  children: React.ReactNode; 
  className?: string;
}) => (
  <p className={className} data-testid="dialog-description">{children}</p>
);

