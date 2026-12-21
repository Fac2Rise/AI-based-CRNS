package com.aiBased.convo_host.config;

import com.aiBased.convo_host.service.RedisSubscriberService;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.data.redis.listener.adapter.MessageListenerAdapter;

public class RedisConfig {

    private static final String MATCH_CHANNEL = "face_matched";

    @Bean
    public RedisMessageListenerContainer redisContainer(
            RedisConnectionFactory connectionFactory,
            MessageListenerAdapter listenerAdapter) {

        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);

        // Bind the subscriber to the 'face_matched' channel
        container.addMessageListener(listenerAdapter, new ChannelTopic(MATCH_CHANNEL));
        return container;
    }

    @Bean
    public MessageListenerAdapter listenerAdapter(RedisSubscriberService subscriberService) {
        // Tells Spring to route incoming messages to the subscriber service
        return new MessageListenerAdapter(subscriberService);
    }
}
