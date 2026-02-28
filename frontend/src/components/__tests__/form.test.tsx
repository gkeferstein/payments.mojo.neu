/**
 * Tests for form.tsx Components
 */

import { render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import * as React from 'react';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from '../ui/form';

jest.mock('@gkeferstein/design', () => ({
  Label: ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) => <label {...props}>{children}</label>,
}));

describe('Form Components', () => {
  it('should render FormItem', () => {
    const TestComponent = () => {
      const form = useForm();
      return (
        <Form {...form}>
          <FormItem>
            <div>Test Content</div>
          </FormItem>
        </Form>
      );
    };

    render(<TestComponent />);

    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('should render FormField with FormItem', () => {
    const TestComponent = () => {
      const form = useForm({ defaultValues: { test: '' } });
      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="test"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Test Field</FormLabel>
                <FormControl>
                  <input {...field} />
                </FormControl>
                <FormDescription>Test description</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
      );
    };

    render(<TestComponent />);

    expect(screen.getByLabelText('Test Field')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
  });

  it('should show error message', async () => {
    const TestComponent = () => {
      const form = useForm({
        defaultValues: { test: '' },
        mode: 'onChange',
      });
      
      // Use useEffect to set error after render to avoid infinite loop
      React.useEffect(() => {
        // Set error in next tick to avoid render loop
        setTimeout(() => {
          form.setError('test', { type: 'required', message: 'Field is required' });
        }, 0);
      }, []);

      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="test"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Test Field</FormLabel>
                <FormControl>
                  <input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
      );
    };

    render(<TestComponent />);

    // Wait for error to be set
    await waitFor(() => {
      expect(screen.getByText('Field is required')).toBeInTheDocument();
    }, { timeout: 2000 });
  });
});
