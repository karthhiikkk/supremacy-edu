const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Use native Deno.serve (no imports required!)
Deno.serve(async (req) => {
  // 1. Handle CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 2. Safely parse the JSON body
    const body = await req.json().catch(() => ({}));
    const { amount } = body;

    // FIX #3: Validate Input
    if (!amount || typeof amount !== 'number' || amount <= 0) {
      throw new Error("A valid numerical amount is required.");
    }

    // FIX #4: Safely fetch Environment Variables
    const key_id = Deno.env.get('RAZORPAY_KEY_ID');
    const key_secret = Deno.env.get('RAZORPAY_KEY_SECRET');

    if (!key_id || !key_secret) {
      throw new Error("Server config error: Missing Razorpay API keys.");
    }

    // FIX #2: Safe Integer Math for Paise
    const amountInPaise = Math.round(amount * 100);

    // 3. Talk to Razorpay
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${key_id}:${key_secret}`),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt: `receipt_${Date.now()}`
      })
    });

    const order = await response.json();

    // FIX #1: Catch Razorpay API Errors explicitly
    if (!response.ok) {
      console.error("Razorpay API Error:", order);
      throw new Error(order.error?.description || "Failed to create order with Razorpay.");
    }
    
    // 4. Send the successful Order ID back to your website
    return new Response(JSON.stringify(order), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    // Safe Error Catching
    const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred.";
    console.error("Function Error:", errorMessage);
    
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});