<?php

declare(strict_types=1);

namespace AstroPress\Bridge\WooCommerce;

use WC_Session_Handler;

/**
 * Lets a guest's pages use the same WooCommerce session as their cart token.
 *
 * WooCommerce's own support for tokens in page requests copies the cart to a new session
 * and never looks at the original again. The checkout would then be based on an old cart.
 */
final class GuestSessionHandler extends WC_Session_Handler
{
    public function init_session_cookie(): void
    {
        $customer_id = CartSession::guestId();
        $cookie = $this->get_session_cookie();

        if ($customer_id === '' || ($cookie && $cookie[0] === $customer_id)) {
            parent::init_session_cookie();
            return;
        }

        $this->_customer_id = $customer_id;
        $this->_data = (array) $this->get_session($customer_id, []);

        // Requests that only carry WooCommerce's own cookie must find the same cart.
        if ($this->_data !== []) {
            $this->set_customer_session_cookie(true);
        }
    }
}
