'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { trackingSchema, type TrackingRequest } from '@/lib/validators';
import { getActivePartners } from '@/lib/constants';

interface TrackingFormProps {
  className?: string;
}

export function TrackingForm({ className = '' }: TrackingFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const partners = getActivePartners();

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<TrackingRequest>({
    resolver: zodResolver(trackingSchema),
    defaultValues: {
      partner: 'tiki',
      resi: '',
      cached: true,
    },
  });

  const selectedPartner = watch('partner');

  const onSubmit = async (data: TrackingRequest) => {
    setIsSubmitting(true);
    try {
      router.push(`/track/${data.partner}/${data.resi}`);
    } catch (error) {
      console.error('Tracking error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={`space-y-6 ${className}`}>
      {/* Partner Selection */}
      <div>
        <label htmlFor="partner" className="block text-sm font-medium text-gray-700 mb-2">
          Logistic Partner
        </label>
        <select
          id="partner"
          {...register('partner')}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 bg-white shadow-sm text-gray-900"
        >
          {partners.map((partner) => (
            <option key={partner.id} value={partner.id}>
              {partner.name}
            </option>
          ))}
        </select>
        {errors.partner && (
          <p className="mt-1 text-sm text-red-600">{errors.partner.message}</p>
        )}
      </div>

      {/* Resi Number Input */}
      <div>
        <label htmlFor="resi" className="block text-sm font-medium text-gray-700 mb-2">
          Tracking Number (Resi)
        </label>
        <input
          type="text"
          id="resi"
          {...register('resi')}
          placeholder="Enter your tracking number"
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 shadow-sm text-gray-900 placeholder-gray-400"
        />
        {errors.resi && (
          <p className="mt-1 text-sm text-red-600">{errors.resi.message}</p>
        )}
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-primary-400 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 disabled:transform-none disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <span className="flex items-center justify-center">
            <svg
              className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            Tracking...
          </span>
        ) : (
          'Track Package'
        )}
      </button>
    </form>
  );
}
