import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const suggestions = [
  'How do I book a service?',
  'How does location work?',
  'When do I pay?',
  'What can a host do?',
  'What is in the admin dashboard?',
];

const getReply = (message) => {
  const text = message.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim();

  if (/^(hi|hello|hey|namaste|नमस्ते|हेलो)(?:\b|$)/.test(text)) {
    return 'Namaste! Main ServeAdda website guide hoon. Home services, booking, location, payment, customer account, host dashboard ya admin portal ke baare mein pooch sakte hain.';
  }

  if (/what is serveadda|about serveadda|website kya|serveadda kya|website ke bare|website ke baare|features|kya kya hai|website kaise use|how.*website work/.test(text)) {
    return 'ServeAdda local home services ke liye booking website hai. Customer services dhoondhkar date/time slot book aur booking track kar sakte hain. Hosts apni agency ke services, slots aur bookings manage karte hain. Super Admin platform ke tenants, users, catalog aur finance manage karta hai.';
  }

  if (/admin|super admin|tenant|platform dashboard|users.*manage|finance.*dashboard|एडमिन|प्रशासक/.test(text)) {
    return 'Admin portal sirf SUPER_ADMIN role ke liye protected hai. Isme Executive Overview, Host Agencies/Tenants, Global Bookings Ledger, Users & Access Control, Master Categories aur Finance & Moderation sections hain. Customer ya Host account se ye portal access nahi hota.';
  }

  if (/plan.*price|price.*plan|subscription.*cost|free trial|starter plan|pro plan|host plan|kitna.*subscription|monthly.*fee/.test(text)) {
    return 'Current Host Dashboard plan cards mein Free Trial ₹0 (up to 5 listings, 14 days), Starter ₹499 (up to 20 listings) aur Pro ₹999 (up to 50 listings) dikhte hain. Subscription/Billing section mein current plan aur upgrade options dekhein.';
  }

  if (/host dashboard|host console|host.*service|add.*service|publish|catalog|working hours|generate.*slot|subscription|plan|billing.*host/.test(text)) {
    return 'Host Dashboard mein agency bookings ka overview, service catalog add/edit, working hours se customer-bookable slots generate/manage, earnings & invoices, customer reviews aur subscription/billing manage hote hain. Service listing limits aur billing current plan ke hisaab se hoti hai.';
  }

  if (/host|partner|provider|agency|service business|business register|register.*service|service.*sell/.test(text)) {
    return 'Service business ke liye “Register as Host” ya “Register as Host Agency” kholiye, agency aur account details submit kijiye, phir login karke Host Dashboard use karein. Wahan overview, service catalog, working hours/slots, bookings, earnings/invoices, reviews aur subscription/billing sections hain.';
  }

  if (/customer dashboard|my bookings|customer portal|booking.*dashboard|customer.*kya.*kar/.test(text)) {
    return 'Customer Dashboard mein services explore karna, booking checkout, My Bookings/status, eligible bookings ki live technician tracking, post-service payment aur completed booking par review dena available hai.';
  }

  if (/track|tracking|live map|live location|technician|professional kaha|status|booking status|meri booking kaha|booking kahan/.test(text)) {
    return 'Customer account se sign in karke My Bookings kholiye. Active booking par tracking available ho to “Track Technician Live” se map dekhein. Host ko apne dashboard se live location share karni hoti hai; tracking har booking mein tabhi dikhegi.';
  }

  if (/location|city|area|gps|current place|my place|jagah|shehar|shahar|pata.*city|location.*change|location.*badal|लोकेशन|शहर|जगह/.test(text)) {
    return 'Home page ke navbar mein Service location dropdown kholiye. “Use my current location” device location se city dhoondhta hai; browser permission Allow honi chahiye. Dropdown ke search box se popular city bhi chun sakte hain. Manual choice browser mein save hoti hai.';
  }

  if (/refund|money back|paise.*wapas|paisa.*wapas/.test(text)) {
    return 'Refund status ya eligibility ka live check is chat mein available nahi hai. Customer Dashboard mein booking aur payment status dekhein; refund policy/processing details ke liye app mein configured support channel se confirm karein.';
  }

  if (/pay|payment|razorpay|bill|advance|upi|card|paise|paisa|payment kab/.test(text)) {
    return 'ServeAdda ka booking flow advance payment ke bina hai. Service complete hone ke baad customer booking se final amount dekhta hai aur configured Razorpay flow se UPI ya card payment kar sakta hai. Subscription billing host ke liye alag section mein hai.';
  }

  if (/review|rating|feedback|stars|rate/.test(text)) {
    return 'Customer Dashboard mein completed booking ke liye review/rating submit karne ka option hota hai. Host apne Host Dashboard ke Customer Reviews section mein feedback dekh sakta hai.';
  }

  if (/search|find|look for|browse|filter|dhoondh|dhundh|talash|खोज|ढूंढ|सेवा दिख/.test(text)) {
    return 'Home page ke top par Search field mein service ka naam likhein, jaise AC, cleaning, electrician ya plumber. Suggestions se service detail khol sakte hain; category chips se results filter hote hain. Service card par Book Now se booking shuru hoti hai.';
  }

  if (/login|account|password|sign in|sign up|register|otp|forgot/.test(text)) {
    return 'Customer ke liye Sign Up aur existing users ke liye Login hai. Login par tenant slug bhi lag sakta hai. Password bhool gaye hon to Login page se Forgot password kholkar email OTP se reset karein. Host account ke liye Register as Host chunein.';
  }

  if (/cancel|reschedule|change.*booking|booking.*change|रद्द|कैंसल/.test(text)) {
    return 'Apni booking Customer Dashboard ke My Bookings mein kholiye aur us booking par jo actions available hain unhi ka use karein. Main cancellation ya rescheduling policy confirm nahi kar sakta kyunki ye booking status/configuration par depend kar sakti hai.';
  }

  if (/book|booking|reserve|appointment|slot|time.*choose|kaise.*book|book.*kaise|service.*lene|बुकिंग|बुक करें|बुक कैसे/.test(text)) {
    return 'Booking ke liye Home par service choose karein, “Book Now” dabayein, available date aur time slot select karein, phir customer/contact aur service address details dekar confirm karein. Booking Customer Dashboard ke My Bookings mein dikhni chahiye.';
  }

  if (/category|categories|service list|services available|kaun si service|konsi service|kya service|plumb|electric|cleaning|salon|carpentry|painting|pest control|ac service|कौन सी सेवा|सेवाएं/.test(text)) {
    return 'Home page par AC & Appliance, Home Cleaning, Electricians, Plumbers, Salon & Grooming, Carpentry, Home Painting aur Pest Control categories hain. Search bar ya category cards se matching service dekhein; package details aur displayed price service card/detail mein milenge.';
  }

  if (/human|person|contact|support|help|insaan|madad|सहायता|मदद/.test(text)) {
    return 'Main website ka automated guide hoon; main booking ya account mein khud changes nahi kar sakta. Booking-specific details dekhne ke liye customer account se My Bookings kholiye. Website mein refund/helpdesk page mujhe nahi mila, isliye policy ya account issue ke liye service provider ya project administrator se contact karein.';
  }

  return 'Mujhe ServeAdda ke Home/services, location dropdown, booking & slots, live tracking, payments, customer account, Host Dashboard, plans, ya Super Admin portal ke baare mein poochhein. Agar jawab kisi exact setting/policy par depend karega, main guess karne ke bajay aapko bataunga.';
};

const SupportChat = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([
    { from: 'assistant', text: 'Namaste! Main ServeAdda website guide hoon. Website ke kisi page, feature ya booking flow ke baare mein poochhiye.' },
  ]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = (value = draft) => {
    const text = value.trim();
    if (!text) return;
    setMessages((current) => [...current, { from: 'user', text }, { from: 'assistant', text: getReply(text) }]);
    setShowSuggestions(false);
    setDraft('');
  };

  return (
    <div className="sa-chat-root">
      {open && (
        <section className="sa-chat-panel" aria-label="ServeAdda help chat">
          <header className="sa-chat-header">
            <div className="sa-chat-avatar" aria-hidden="true">S</div>
            <div className="sa-chat-heading">
              <strong>ServeAdda help</strong>
            <span><i /> Website guide · Instant answers</span>
            </div>
            <button className="sa-chat-close" type="button" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </header>

          <div className="sa-chat-intro">
            <span className="sa-chat-intro-icon" aria-hidden="true">✦</span>
            <div><strong>Ask about any page</strong><span>Services, location, bookings, payments, Host or Admin.</span></div>
          </div>

          <div className="sa-chat-messages" ref={listRef} aria-live="polite" aria-relevant="additions">
            {messages.map((message, index) => (
              <div className={`sa-chat-message sa-chat-message-${message.from}`} key={`${message.from}-${index}`}>
                {message.text}
              </div>
            ))}
            {showSuggestions && (
              <div className="sa-chat-suggestions" aria-label="Suggested questions">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)}>{suggestion}<span aria-hidden="true">↗</span></button>
                ))}
              </div>
            )}
            {messages.length > 1 && (
              <div className="sa-chat-actions">
                <button type="button" onClick={() => { setOpen(false); navigate('/'); }}>Explore services</button>
                <button type="button" onClick={() => { setOpen(false); navigate('/customer'); }}>My bookings</button>
                <button type="button" onClick={() => { setOpen(false); navigate('/register?tab=host'); }}>Join as a partner</button>
              </div>
            )}
          </div>

          <form className="sa-chat-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              aria-label="Write a message"
              maxLength={500}
            />
            <button type="submit" aria-label="Send message" disabled={!draft.trim()}>➤</button>
          </form>
          <div className="sa-chat-footnote">Answers are based on ServeAdda website features · Don’t share passwords or payment details</div>
        </section>
      )}

      <button
        className={`sa-chat-launcher${open ? ' is-open' : ''}`}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close ServeAdda help chat' : 'Open ServeAdda help chat'}
      >
        <span className="sa-chat-launcher-icon" aria-hidden="true">{open ? '×' : '✦'}</span>
        {!open && <><span className="sa-chat-launcher-label">Need help?</span><span className="sa-chat-launcher-dot" /></>}
      </button>
    </div>
  );
};

export default SupportChat;
